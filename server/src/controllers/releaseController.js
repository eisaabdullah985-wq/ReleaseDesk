import { RELEASE_STATUS, getAllowedActions } from '../constants/releaseStatus.js';
import { Release } from '../models/Release.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  rollbackProductionRelease,
  transitionReleaseStatus,
} from '../utils/releaseWorkflow.js';
import {
  createReleaseSchema,
  parseBody,
  rollbackSchema,
  updateStatusSchema,
} from '../utils/validators.js';

function formatRelease(release) {
  const json = release.toJSON();
  return {
    ...json,
    allowedActions: getAllowedActions(json.status),
  };
}

export const listReleasesForService = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  const releases = await Release.find({ serviceId: service._id, ownerId: req.user._id })
    .populate('history.changedBy', 'name email')
    .sort({ createdAt: -1 });

  return res.status(200).json({
    service,
    releases: releases.map(formatRelease),
  });
});

export const createRelease = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  const { version, notes } = parseBody(createReleaseSchema, req.body);

  const release = await Release.create({
    serviceId: service._id,
    ownerId: req.user._id,
    version,
    notes,
    status: RELEASE_STATUS.PENDING,
    history: [
      {
        fromStatus: null,
        toStatus: RELEASE_STATUS.PENDING,
        note: 'Release created',
        changedBy: req.user._id,
        changedAt: new Date(),
      },
    ],
  });

  await release.populate('history.changedBy', 'name email');
  return res.status(201).json({ release: formatRelease(release) });
});

export const getRelease = asyncHandler(async (req, res) => {
  const release = await Release.findOne({ _id: req.params.id, ownerId: req.user._id })
    .populate('serviceId', 'name repoUrl description')
    .populate('replacesReleaseId', 'version status')
    .populate('history.changedBy', 'name email');

  if (!release) {
    throw new AppError('Release not found.', 404);
  }

  const json = release.toJSON();
  return res.status(200).json({
    release: {
      ...json,
      service: json.serviceId && typeof release.serviceId === 'object' ? {
        id: release.serviceId._id.toString(),
        name: release.serviceId.name,
        description: release.serviceId.description,
        repoUrl: release.serviceId.repoUrl,
      } : undefined,
      serviceId: release.serviceId?._id?.toString() ?? json.serviceId,
      replacesRelease:
        release.replacesReleaseId && typeof release.replacesReleaseId === 'object'
          ? {
              id: release.replacesReleaseId._id.toString(),
              version: release.replacesReleaseId.version,
              status: release.replacesReleaseId.status,
            }
          : null,
      replacesReleaseId: release.replacesReleaseId?._id?.toString() ?? null,
      allowedActions: getAllowedActions(json.status),
    },
  });
});

export const updateReleaseStatus = asyncHandler(async (req, res) => {
  const { status, note } = parseBody(updateStatusSchema, req.body);

  const { release, supersededRelease } = await transitionReleaseStatus({
    releaseId: req.params.id,
    ownerId: req.user._id,
    toStatus: status,
    note,
    userId: req.user._id,
  });

  await release.populate('history.changedBy', 'name email');

  return res.status(200).json({
    release: formatRelease(release),
    supersededRelease: supersededRelease ? formatRelease(supersededRelease) : null,
  });
});

export const rollbackRelease = asyncHandler(async (req, res) => {
  const { note } = parseBody(rollbackSchema, req.body);

  const { rolledBackRelease, restoredRelease } = await rollbackProductionRelease({
    releaseId: req.params.id,
    ownerId: req.user._id,
    note,
    userId: req.user._id,
  });

  await rolledBackRelease.populate('history.changedBy', 'name email');
  if (restoredRelease) {
    await restoredRelease.populate('history.changedBy', 'name email');
  }

  return res.status(200).json({
    release: formatRelease(rolledBackRelease),
    restoredRelease: restoredRelease ? formatRelease(restoredRelease) : null,
  });
});
