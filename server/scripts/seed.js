import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env, validateEnv } from '../src/config/env.js';
import { RELEASE_STATUS } from '../src/constants/releaseStatus.js';
import { Release } from '../src/models/Release.js';
import { Service } from '../src/models/Service.js';
import { User } from '../src/models/User.js';

const DEMO_EMAIL = 'demo@releasedesk.dev';
const DEMO_PASSWORD = 'Password123!';

async function seed() {
  validateEnv();
  await connectDB(env.mongoUri);

  let user = await User.findOne({ email: DEMO_EMAIL });
  if (!user) {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    user = await User.create({
      name: 'Demo Engineer',
      email: DEMO_EMAIL,
      passwordHash,
    });
    console.log(`Created demo user: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } else {
    console.log(`Demo user already exists: ${DEMO_EMAIL}`);
  }

  let payments = await Service.findOne({ ownerId: user._id, name: 'payments-api' });
  if (!payments) {
    payments = await Service.create({
      name: 'payments-api',
      description: 'Processes checkout charges, refunds, and webhook verification.',
      repoUrl: 'https://github.com/example/payments-api',
      ownerId: user._id,
    });

    const v1 = await Release.create({
      serviceId: payments._id,
      ownerId: user._id,
      version: 'v1.0.0',
      notes: 'Initial stable payments API release.',
      gitBranch: 'release/v1.0.0',
      commitHash: '4a91f2c',
      pushedToGit: true,
      status: RELEASE_STATUS.SUPERSEDED,
      history: [
        { fromStatus: null, toStatus: RELEASE_STATUS.PENDING, note: 'Release created', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.PENDING, toStatus: RELEASE_STATUS.IN_STAGING, note: 'Deployed to staging', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.IN_STAGING, toStatus: RELEASE_STATUS.STAGING_PASSED, note: 'Smoke & refund tests passed', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.STAGING_PASSED, toStatus: RELEASE_STATUS.IN_PRODUCTION, note: 'Promoted to production', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.IN_PRODUCTION, toStatus: RELEASE_STATUS.SUPERSEDED, note: 'Superseded by v1.1.0', changedBy: user._id },
      ],
    });

    await Release.create({
      serviceId: payments._id,
      ownerId: user._id,
      version: 'v1.1.0',
      notes: 'Added idempotency keys for retry-safe charges.',
      gitBranch: 'release/v1.1.0',
      commitHash: '8b2c4e1',
      pushedToGit: true,
      status: RELEASE_STATUS.IN_PRODUCTION,
      replacesReleaseId: v1._id,
      history: [
        { fromStatus: null, toStatus: RELEASE_STATUS.PENDING, note: 'Release created', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.PENDING, toStatus: RELEASE_STATUS.IN_STAGING, note: 'Deployed to staging', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.IN_STAGING, toStatus: RELEASE_STATUS.STAGING_PASSED, note: 'Verified retry handling', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.STAGING_PASSED, toStatus: RELEASE_STATUS.IN_PRODUCTION, note: 'Promoted to production', changedBy: user._id },
      ],
    });

    await Release.create({
      serviceId: payments._id,
      ownerId: user._id,
      version: 'v1.2.0',
      notes: 'Webhook signature rotation and faster receipt lookup.',
      gitBranch: 'feat/webhook-rotation',
      commitHash: 'd7e30b9',
      pushedToGit: false,
      status: RELEASE_STATUS.IN_STAGING,
      history: [
        { fromStatus: null, toStatus: RELEASE_STATUS.PENDING, note: 'Release created', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.PENDING, toStatus: RELEASE_STATUS.IN_STAGING, note: 'Currently testing in staging', changedBy: user._id },
      ],
    });

    console.log('Seeded service: payments-api (with v1.0.0, v1.1.0, v1.2.0)');
  } else {
    console.log('Service payments-api already exists; skipping.');
  }

  let gateway = await Service.findOne({ ownerId: user._id, name: 'auth-gateway' });
  if (!gateway) {
    gateway = await Service.create({
      name: 'auth-gateway',
      description: 'Handles OAuth callbacks, session issuance, and rate limiting.',
      repoUrl: 'https://github.com/example/auth-gateway',
      ownerId: user._id,
    });

    await Release.create({
      serviceId: gateway._id,
      ownerId: user._id,
      version: 'v2.0.0',
      notes: 'Upgraded token signing key rotation logic.',
      status: RELEASE_STATUS.FAILED,
      history: [
        { fromStatus: null, toStatus: RELEASE_STATUS.PENDING, note: 'Release created', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.PENDING, toStatus: RELEASE_STATUS.IN_STAGING, note: 'Deployed to staging', changedBy: user._id },
        { fromStatus: RELEASE_STATUS.IN_STAGING, toStatus: RELEASE_STATUS.FAILED, note: 'Callback redirect mismatch in staging', changedBy: user._id },
      ],
    });

    await Release.create({
      serviceId: gateway._id,
      ownerId: user._id,
      version: 'v2.0.1',
      notes: 'Fix callback redirect validation.',
      status: RELEASE_STATUS.PENDING,
      history: [
        { fromStatus: null, toStatus: RELEASE_STATUS.PENDING, note: 'Release created', changedBy: user._id },
      ],
    });

    console.log('Seeded service: auth-gateway (with v2.0.0, v2.0.1)');
  } else {
    console.log('Service auth-gateway already exists; skipping.');
  }

  await disconnectDB();
  console.log('Seed complete.');
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
