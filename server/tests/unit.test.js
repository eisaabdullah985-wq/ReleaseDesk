import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RELEASE_STATUS,
  canManuallyTransition,
  getAllowedActions,
} from '../src/constants/releaseStatus.js';
import {
  createReleaseSchema,
  parseBody,
  registerSchema,
  serviceSchema,
  updateGitInfoSchema,
  updateStatusSchema,
} from '../src/utils/validators.js';

test('allowed manual status transitions follow the state table strictly', () => {
  assert.equal(canManuallyTransition(RELEASE_STATUS.PENDING, RELEASE_STATUS.IN_STAGING), true);
  assert.equal(canManuallyTransition(RELEASE_STATUS.PENDING, RELEASE_STATUS.IN_PRODUCTION), false);
  assert.equal(canManuallyTransition(RELEASE_STATUS.PENDING, RELEASE_STATUS.STAGING_PASSED), false);

  assert.equal(canManuallyTransition(RELEASE_STATUS.IN_STAGING, RELEASE_STATUS.STAGING_PASSED), true);
  assert.equal(canManuallyTransition(RELEASE_STATUS.IN_STAGING, RELEASE_STATUS.FAILED), true);
  assert.equal(canManuallyTransition(RELEASE_STATUS.IN_STAGING, RELEASE_STATUS.IN_PRODUCTION), false);

  assert.equal(canManuallyTransition(RELEASE_STATUS.STAGING_PASSED, RELEASE_STATUS.IN_PRODUCTION), true);
  assert.equal(canManuallyTransition(RELEASE_STATUS.STAGING_PASSED, RELEASE_STATUS.FAILED), false);

  // Superseded, failed, rolled_back, and direct in_production changes are blocked
  assert.equal(canManuallyTransition(RELEASE_STATUS.IN_PRODUCTION, RELEASE_STATUS.ROLLED_BACK), false);
  assert.equal(canManuallyTransition(RELEASE_STATUS.IN_PRODUCTION, RELEASE_STATUS.SUPERSEDED), false);
  assert.equal(canManuallyTransition(RELEASE_STATUS.SUPERSEDED, RELEASE_STATUS.IN_PRODUCTION), false);
  assert.equal(canManuallyTransition(RELEASE_STATUS.FAILED, RELEASE_STATUS.IN_STAGING), false);
  assert.equal(canManuallyTransition(RELEASE_STATUS.ROLLED_BACK, RELEASE_STATUS.IN_PRODUCTION), false);
});

test('getAllowedActions only enables rollback for in_production releases', () => {
  assert.deepEqual(getAllowedActions(RELEASE_STATUS.PENDING), {
    transitions: [RELEASE_STATUS.IN_STAGING],
    canRollback: false,
  });
  assert.deepEqual(getAllowedActions(RELEASE_STATUS.IN_PRODUCTION), {
    transitions: [],
    canRollback: true,
  });
  assert.deepEqual(getAllowedActions(RELEASE_STATUS.FAILED), {
    transitions: [],
    canRollback: false,
  });
});

test('validators accept valid inputs and reject unsafe or malformed inputs', () => {
  const user = parseBody(registerSchema, {
    name: 'Eisa Abdullah',
    email: 'EISA@Example.COM',
    password: 'Password123!',
  });
  assert.equal(user.email, 'eisa@example.com');

  assert.throws(() =>
    parseBody(serviceSchema, {
      name: 'payments-api',
      repoUrl: 'javascript:alert(1)',
    })
  );

  const validService = parseBody(serviceSchema, {
    name: 'payments-api',
    repoUrl: 'https://github.com/example/payments-api',
  });
  assert.equal(validService.name, 'payments-api');

  const release = parseBody(createReleaseSchema, {
    version: 'v1.2.0-rc.1',
    notes: 'Testing candidate',
  });
  assert.equal(release.version, 'v1.2.0-rc.1');

  assert.throws(() =>
    parseBody(createReleaseSchema, {
      version: 'latest',
    })
  );

  assert.throws(() =>
    parseBody(updateStatusSchema, {
      status: RELEASE_STATUS.SUPERSEDED,
    })
  );

  assert.throws(() =>
    parseBody(updateStatusSchema, {
      status: RELEASE_STATUS.ROLLED_BACK,
    })
  );
});

test('git traceability validators enforce branch and commit SHA formats', () => {
  const rel = parseBody(createReleaseSchema, {
    version: 'v1.4.0',
    gitBranch: 'release/v1.4.0',
    commitHash: 'A1B2C3D',
    pushedToGit: true,
  });
  assert.equal(rel.gitBranch, 'release/v1.4.0');
  assert.equal(rel.commitHash, 'a1b2c3d');
  assert.equal(rel.pushedToGit, true);

  assert.throws(() =>
    parseBody(updateGitInfoSchema, {
      gitBranch: 'bad branch name',
      pushedToGit: true,
    })
  );

  assert.throws(() =>
    parseBody(updateGitInfoSchema, {
      gitBranch: 'main',
      commitHash: 'not-a-sha!',
      pushedToGit: true,
    })
  );

  const defaults = parseBody(createReleaseSchema, { version: 'v1.5.0' });
  assert.equal(defaults.gitBranch, '');
  assert.equal(defaults.commitHash, '');
  assert.equal(defaults.pushedToGit, false);
});
