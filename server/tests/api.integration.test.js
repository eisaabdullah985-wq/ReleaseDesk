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

    await request
      .patch(`/api/releases/${rel1Id}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'in_production' })
      .expect(200);

    // 6. Promote v1.1.0 -> should supersede v1.0.0
    const rel2Res = await request
      .post(`/api/services/${serviceId}/releases`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ version: 'v1.1.0', notes: 'Second release' });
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
