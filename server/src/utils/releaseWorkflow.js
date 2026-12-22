import mongoose from 'mongoose';
import { dbSupportsTransactions } from '../config/db.js';
import {
  RELEASE_STATUS,
  canManuallyTransition,
} from '../constants/releaseStatus.js';
import { Release } from '../models/Release.js';
import { AppError } from './AppError.js';

function withSession(query, session) {
  return session ? query.session(session) : query;
}

async function runWithOptionalTransaction(work) {
  if (!dbSupportsTransactions()) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

function buildHistoryEntry({ fromStatus, toStatus, note, userId }) {
  return {
    fromStatus,
    toStatus,
    note: note || '',
    changedBy: userId,
    changedAt: new Date(),
  };
}

/**
 * Transitions a release status following the strict state machine.
 * Handles:
 * - max 1 release in_staging per service
 * - max 1 release in_production per service (auto-superseding the previous live release)
 */
export async function transitionReleaseStatus({ releaseId, ownerId, toStatus, note, userId }) {
  return runWithOptionalTransaction(async (session) => {
    const release = await withSession(
      Release.findOne({ _id: releaseId, ownerId }),
      session
    );

    if (!release) {
      throw new AppError('Release not found.', 404);
    }

    const fromStatus = release.status;
    if (!canManuallyTransition(fromStatus, toStatus)) {
      throw new AppError(
        `Cannot move release ${release.version} from "${fromStatus}" to "${toStatus}".`,
        400
      );
    }

    // Rule: only one release can be in staging at a time per service
    if (toStatus === RELEASE_STATUS.IN_STAGING) {
      const existingStaging = await withSession(
        Release.findOne({
          serviceId: release.serviceId,
          status: RELEASE_STATUS.IN_STAGING,
          _id: { $ne: release._id },
        }),
        session
      );

      if (existingStaging) {
        throw new AppError(
          `Version ${existingStaging.version} is already in staging. Mark it as staging passed or failed before staging another version.`,
          409
        );
      }
    }

    let supersededRelease = null;

    // Rule: promoting to production requires Git traceability (branch recorded + pushed to Git)
    if (toStatus === RELEASE_STATUS.IN_PRODUCTION) {
      if (!release.gitBranch || !release.pushedToGit) {
        const missing = [];
        if (!release.gitBranch) missing.push('Git branch');
        if (!release.pushedToGit) missing.push('pushed-to-Git confirmation');
        throw new AppError(
          `Cannot promote ${release.version} to production until ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} recorded. Update Git info first to avoid unpushed production builds.`,
          400
        );
      }

      const currentProd = await withSession(
        Release.findOne({
          serviceId: release.serviceId,
          status: RELEASE_STATUS.IN_PRODUCTION,
          _id: { $ne: release._id },
        }),
        session
      );

      if (currentProd) {
        currentProd.status = RELEASE_STATUS.SUPERSEDED;
        currentProd.history.push(
          buildHistoryEntry({
            fromStatus: RELEASE_STATUS.IN_PRODUCTION,
            toStatus: RELEASE_STATUS.SUPERSEDED,
            note: `Superseded by ${release.version}`,
            userId,
          })
        );
        await currentProd.save(session ? { session } : undefined);
        supersededRelease = currentProd;
        release.replacesReleaseId = currentProd._id;
      } else {
        release.replacesReleaseId = null;
      }
    }

    release.status = toStatus;
    release.history.push(
      buildHistoryEntry({
        fromStatus,
        toStatus,
        note: note || (toStatus === RELEASE_STATUS.IN_PRODUCTION ? 'Promoted to production' : ''),
        userId,
      })
    );

    try {
      await release.save(session ? { session } : undefined);
    } catch (err) {
      // Best-effort rollback on standalone MongoDB when transactions aren't available
      if (!session && supersededRelease) {
        supersededRelease.status = RELEASE_STATUS.IN_PRODUCTION;
        supersededRelease.history.pop();
        await supersededRelease.save();
      }
      throw err;
    }

    return { release, supersededRelease };
  });
}

/**
 * Rolls back the current in_production release.
 * Marks it rolled_back and restores its replacesReleaseId (if it is still superseded).
 */
export async function rollbackProductionRelease({ releaseId, ownerId, note, userId }) {
  return runWithOptionalTransaction(async (session) => {
    const release = await withSession(
      Release.findOne({ _id: releaseId, ownerId }),
      session
    );

    if (!release) {
      throw new AppError('Release not found.', 404);
    }

    if (release.status !== RELEASE_STATUS.IN_PRODUCTION) {
      throw new AppError(
        `Only an in_production release can be rolled back. Current status is "${release.status}".`,
        400
      );
    }

    let previousRelease = null;
    if (release.replacesReleaseId) {
      previousRelease = await withSession(
        Release.findOne({
          _id: release.replacesReleaseId,
          serviceId: release.serviceId,
          ownerId,
          status: RELEASE_STATUS.SUPERSEDED,
        }),
        session
      );
    }

    release.status = RELEASE_STATUS.ROLLED_BACK;
    release.history.push(
      buildHistoryEntry({
        fromStatus: RELEASE_STATUS.IN_PRODUCTION,
        toStatus: RELEASE_STATUS.ROLLED_BACK,
        note:
          note ||
          (previousRelease
            ? `Rolled back to ${previousRelease.version}`
            : 'Rolled back (no previous production release to restore)'),
        userId,
      })
    );

    await release.save(session ? { session } : undefined);

    if (previousRelease) {
      previousRelease.status = RELEASE_STATUS.IN_PRODUCTION;
      previousRelease.history.push(
        buildHistoryEntry({
          fromStatus: RELEASE_STATUS.SUPERSEDED,
          toStatus: RELEASE_STATUS.IN_PRODUCTION,
          note: `Restored by rollback of ${release.version}`,
          userId,
        })
      );

      try {
        await previousRelease.save(session ? { session } : undefined);
      } catch (err) {
        if (!session) {
          release.status = RELEASE_STATUS.IN_PRODUCTION;
          release.history.pop();
          await release.save();
        }
        throw err;
      }
    }

    return {
      rolledBackRelease: release,
      restoredRelease: previousRelease,
    };
  });
}
