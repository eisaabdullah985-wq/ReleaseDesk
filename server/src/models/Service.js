import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    repoUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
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
        if (ret.ownerId) {
          ret.ownerId = ret.ownerId.toString();
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Prevent duplicate service names for the same owner (case-insensitive via collation in query or exact trimmed match)
serviceSchema.index({ ownerId: 1, name: 1 }, { unique: true });

export const Service = mongoose.model('Service', serviceSchema);
