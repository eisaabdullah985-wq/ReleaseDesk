import mongoose from 'mongoose';
import { ALL_RELEASE_STATUSES, RELEASE_STATUS } from '../constants/releaseStatus.js';

const historyEntrySchema = new mongoose.Schema(
  {
    fromStatus: {
      type: String,
      enum: [...ALL_RELEASE_STATUSES, null],
      default: null,
    },
    toStatus: {
      type: String,
      enum: ALL_RELEASE_STATUSES,
      required: true,
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { _id: false }
);

const releaseSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    version: {
      type: String,
      required: [true, 'Version is required'],
      trim: true,
      maxlength: 40,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    // Git traceability to prevent "mystery builds" uploaded without pushing source code
    gitBranch: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    commitHash: {
      type: String,
      default: '',
      trim: true,
      maxlength: 40,
    },
    pushedToGit: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ALL_RELEASE_STATUSES,
      default: RELEASE_STATUS.PENDING,
      required: true,
    },
    // Tracks the production release that this release superseded when promoted,
    // so rollback can deterministically restore it.
    replacesReleaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Release',
      default: null,
    },
    history: {
      type: [historyEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        if (ret._id) {
          ret.id = ret._id.toString();
          delete ret._id;
        }
        ret.serviceId = ret.serviceId?._id?.toString?.() ?? ret.serviceId?.toString?.() ?? ret.serviceId;
        ret.ownerId = ret.ownerId?._id?.toString?.() ?? ret.ownerId?.toString?.() ?? ret.ownerId;
        ret.replacesReleaseId = ret.replacesReleaseId
          ? ret.replacesReleaseId._id?.toString?.() ?? ret.replacesReleaseId.toString?.() ?? ret.replacesReleaseId
          : null;
        if (Array.isArray(ret.history)) {
          ret.history = ret.history.map((entry) => {
            const actor = entry.changedBy;
            if (actor && typeof actor === 'object' && actor.email) {
              return {
                ...entry,
                changedBy: {
                  id: actor._id?.toString?.() ?? actor.id,
                  name: actor.name,
                  email: actor.email,
                },
              };
            }
            return {
              ...entry,
              changedBy: actor?.toString?.() ?? actor,
            };
          });
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

// 1. Version number cannot repeat within the same service
releaseSchema.index(
  { serviceId: 1, version: 1 },
  { unique: true, name: 'unique_version_per_service' }
);

// 2. At most one release can be in production per service
releaseSchema.index(
  { serviceId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: RELEASE_STATUS.IN_PRODUCTION },
    name: 'unique_active_production_per_service',
  }
);

// 3. At most one release can be in staging per service
releaseSchema.index(
  { serviceId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: RELEASE_STATUS.IN_STAGING },
    name: 'unique_active_staging_per_service',
  }
);

export const Release = mongoose.model('Release', releaseSchema);
