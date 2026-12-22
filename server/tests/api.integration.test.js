import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Release } from '../src/models/Release.js';
import { Service } from '../src/models/Service.js';
import { User } from '../src/models/User.js';

const testMongoUri = process.env.TEST_MONGODB_URI;
const shouldSkip = !testMongoUri;

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test-jwt-secret-for-integration-suite';
}

const SKIP_MSG = 'Set TEST_MONGODB_URI to run MongoDB integration tests';

let request;

before(async () => {
  if (shouldSkip) return;
  await connectDB(testMongoUri);
  await Promise.all([User.init(), Service.init(), Release.init()]);
  await Promise.all([User.deleteMany({}), Service.deleteMany({}), Release.deleteMany({})]);
  request = supertest(createApp());
});

after(async () => {
  if (shouldSkip) return;
  await Promise.all([User.deleteMany({}), Service.deleteMany({}), Release.deleteMany({})]);
  await disconnectDB();
});

function skipIf() {
  return shouldSkip ? SKIP_MSG : false;
}

async function setupService(prefix) {
  const reg = await request.post('/api/auth/register').send({
    name: prefix,
    email: `${prefix}@test.dev`,
    password: 'Password123!',
  });
  assert.equal(reg.status, 201);
  const token = reg.body.token;

  const svc = await request
    .post('/api/services')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: `${prefix}-service` });
  assert.equal(svc.status, 201);
  return { token, serviceId: svc.body.service.id };
}

async function createRelease(token, serviceId, version, extra = {}) {
  const res = await request
    .post(`/api/services/${serviceId}/releases`)
    .set('Authorization', `Bearer ${token}`)
    .send({ version, ...extra });
  assert.equal(res.status, 201);
  return res.body.release;
}

async function stageRelease(token, releaseId) {
  await request
    .patch(`/api/releases/${releaseId}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'in_staging' })
    .expect(200);
}

// Drives a release through pending -> in_staging -> staging_passed -> in_production.
// Returns the body of the final (in_production) transition response.
async function advanceToInProduction(token, releaseId) {
  await stageRelease(token, releaseId);
  await request
    .patch(`/api/releases/${releaseId}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'staging_passed' })
    .expect(200);
  const res = await request
    .patch(`/api/releases/${releaseId}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'in_production' })
    .expect(200);
  return res.body;
}

test(
  'end-to-end release lifecycle, rollback, duplicate checks, and owner isolation',
  { skip: shouldSkip ? 'Set TEST_MONGODB_URI to run MongoDB integration tests' : false },
  async () => {
    // 1. Register two isolated users
    const userARes = await request.post('/api/auth/register').send({
      name: 'User A',
      email: 'usera@test.dev',
      password: 'Password123!',
    });
    assert.equal(userARes.status, 201);
    const tokenA = userARes.body.token;

    const userBRes = await request.post('/api/auth/register').send({
      name: 'User B',
      email: 'userb@test.dev',
      password: 'Password123!',
    });
    assert.equal(userBRes.status, 201);
    const tokenB = userBRes.body.token;

    // 2. Create service for User A
    const serviceRes = await request
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'payments-api', description: 'Checkout API' });
    assert.equal(serviceRes.status, 201);
    const serviceId = serviceRes.body.service.id;

    // 3. User B cannot view User A's service
    const forbiddenService = await request
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(forbiddenService.status, 404);

    // 4. Invalid ObjectId returns 400
    const badId = await request
      .get('/api/services/not-an-object-id')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(badId.status, 400);

    // 5. Create v1.0.0 and promote pending -> in_staging -> staging_passed -> in_production
    const rel1Res = await request
      .post(`/api/services/${serviceId}/releases`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ version: 'v1.0.0', notes: 'Initial' });
    assert.equal(rel1Res.status, 201);
    const rel1Id = rel1Res.body.release.id;

    // Duplicate version blocked (409)
    const dupRes = await request
      .post(`/api/services/${serviceId}/releases`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ version: 'v1.0.0' });
    assert.equal(dupRes.status, 409);

    // Skipping staging blocked (400)
    const skipRes = await request
      .patch(`/api/releases/${rel1Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'in_production' });
    assert.equal(skipRes.status, 400);

    await request
      .patch(`/api/releases/${rel1Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'in_staging' })
      .expect(200);

    await request
      .patch(`/api/releases/${rel1Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'staging_passed' })
      .expect(200);

    // Unpushed release cannot be promoted to production (400)
    await request
      .patch(`/api/releases/${rel1Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'in_production' })
      .expect(400);

    // Record Git branch + pushedToGit confirmation, then promote
    await request
      .patch(`/api/releases/${rel1Id}/git`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ gitBranch: 'release/v1.0.0', commitHash: '4a91f2c', pushedToGit: true })
      .expect(200);

    await request
      .patch(`/api/releases/${rel1Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'in_production' })
      .expect(200);

    // 6. Promote v1.1.0 -> should supersede v1.0.0
    const rel2Res = await request
      .post(`/api/services/${serviceId}/releases`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        version: 'v1.1.0',
        notes: 'Second release',
        gitBranch: 'release/v1.1.0',
        commitHash: '8b2c4e1',
        pushedToGit: true,
      });
    const rel2Id = rel2Res.body.release.id;

    await request
      .patch(`/api/releases/${rel2Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'in_staging' })
      .expect(200);

    await request
      .patch(`/api/releases/${rel2Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'staging_passed' })
      .expect(200);

    const promote2 = await request
      .patch(`/api/releases/${rel2Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'in_production' })
      .expect(200);
    assert.equal(promote2.body.supersededRelease.version, 'v1.0.0');
    assert.equal(promote2.body.supersededRelease.status, 'superseded');

    // 7. Roll back v1.1.0 -> v1.0.0 becomes in_production again
    const rollbackRes = await request
      .post(`/api/releases/${rel2Id}/rollback`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ note: 'Bug in checkout webhook' })
      .expect(200);
    assert.equal(rollbackRes.body.release.status, 'rolled_back');
    assert.equal(rollbackRes.body.restoredRelease.version, 'v1.0.0');
    assert.equal(rollbackRes.body.restoredRelease.status, 'in_production');
  }
);

test(
  'staging a second release while one is already in_staging returns 409',
  { skip: skipIf() },
  async () => {
    const { token, serviceId } = await setupService('staging-dup');

    const rel1 = await createRelease(token, serviceId, 'v1.0.0');
    await stageRelease(token, rel1.id);

    // rel1 is in_staging; rel2 (pending) must not be allowed to stage too
    const rel2 = await createRelease(token, serviceId, 'v2.0.0');

    const res = await request
      .patch(`/api/releases/${rel2.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'in_staging' });
    assert.equal(res.status, 409);
  }
);

test(
  'direct PATCH status to "superseded" or "rolled_back" returns 400',
  { skip: skipIf() },
  async () => {
    const { token, serviceId } = await setupService('bad-status-targets');

    const rel = await createRelease(token, serviceId, 'v1.0.0');

    const supersededRes = await request
      .patch(`/api/releases/${rel.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'superseded' });
    assert.equal(supersededRes.status, 400);

    const rolledBackRes = await request
      .patch(`/api/releases/${rel.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'rolled_back' });
    assert.equal(rolledBackRes.status, 400);
  }
);

test(
  'editing Git info on a superseded release via PATCH /api/releases/:id/git returns 400',
  { skip: skipIf() },
  async () => {
    const { token, serviceId } = await setupService('git-on-superseded');

    const rel1 = await createRelease(token, serviceId, 'v1.0.0', {
      gitBranch: 'release/v1.0.0',
      commitHash: '4a91f2c',
      pushedToGit: true,
    });
    await advanceToInProduction(token, rel1.id);

    const rel2 = await createRelease(token, serviceId, 'v1.1.0', {
      gitBranch: 'release/v1.1.0',
      commitHash: '8b2c4e1',
      pushedToGit: true,
    });
    const promoteRes = await advanceToInProduction(token, rel2.id);
    // rel2's promotion supersedes rel1
    assert.equal(promoteRes.supersededRelease.version, 'v1.0.0');
    assert.equal(promoteRes.supersededRelease.status, 'superseded');

    // Now rel1 is superseded; editing its Git info must be rejected with 400.
    const gitRes = await request
      .patch(`/api/releases/${rel1.id}/git`)
      .set('Authorization', `Bearer ${token}`)
      .send({ gitBranch: 'feature/hack', commitHash: 'aaaa1111', pushedToGit: true });
    assert.equal(gitRes.status, 400);

    // Verify Git info was not changed
    const gotRes = await request
      .get(`/api/releases/${rel1.id}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(gotRes.status, 200);
    assert.equal(gotRes.body.release.gitBranch, 'release/v1.0.0');
  }
);

test(
  'rolling back a non-production release returns 400',
  { skip: skipIf() },
  async () => {
    const { token, serviceId } = await setupService('rollback-nonprod');

    // Pending release
    const relPending = await createRelease(token, serviceId, 'v1.0.0');
    const resPending = await request
      .post(`/api/releases/${relPending.id}/rollback`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'x' });
    assert.equal(resPending.status, 400);

    // In-staging release
    const relStaging = await createRelease(token, serviceId, 'v1.1.0');
    await stageRelease(token, relStaging.id);
    const resStaging = await request
      .post(`/api/releases/${relStaging.id}/rollback`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'x' });
    assert.equal(resStaging.status, 400);
  }
);

test(
  'rolling back the first production release (no predecessor) succeeds with restoredRelease null',
  { skip: skipIf() },
  async () => {
    const { token, serviceId } = await setupService('rollback-first');

    const rel1 = await createRelease(token, serviceId, 'v1.0.0', {
      gitBranch: 'release/v1.0.0',
      commitHash: '4a91f2c',
      pushedToGit: true,
    });
    await advanceToInProduction(token, rel1.id);

    const res = await request
      .post(`/api/releases/${rel1.id}/rollback`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'First release rolled back' });
    assert.equal(res.status, 200);
    assert.equal(res.body.release.status, 'rolled_back');
    assert.equal(res.body.restoredRelease, null);
  }
);

test(
  'deleting a service cascades and deletes its releases',
  { skip: skipIf() },
  async () => {
    const { token, serviceId } = await setupService('cascade');

    await createRelease(token, serviceId, 'v1.0.0');

    const del = await request
      .delete(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(del.status, 200);

    assert.equal(await Service.findOne({ _id: serviceId }), null);
    assert.equal(await Release.findOne({ serviceId: serviceId }), null);
  }
);

test(
  'deleting a release succeeds only when pending and returns 400 once staged',
  { skip: skipIf() },
  async () => {
    const { token, serviceId } = await setupService('delete-release');

    const pendingRel = await createRelease(token, serviceId, 'v1.0.0');
    const delPending = await request
      .delete(`/api/releases/${pendingRel.id}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delPending.status, 200);
    assert.equal(await Release.findOne({ _id: pendingRel.id }), null);

    const stagedRel = await createRelease(token, serviceId, 'v1.1.0');
    await stageRelease(token, stagedRel.id);
    const delStaged = await request
      .delete(`/api/releases/${stagedRel.id}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delStaged.status, 400);
    assert.notEqual(await Release.findOne({ _id: stagedRel.id }), null);
  }
);
