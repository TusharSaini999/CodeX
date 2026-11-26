import mongoose from 'mongoose';

const logSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['ADMIN_ACTIVITY', 'PUBLIC_ACCESS'],
      required: true,
    },
    action: {
      type: String,
      required: true,
    },
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
    },
    adminName: {
      type: String,
    },
    adminRole: {
      type: String,
      enum: ['Admin', 'SuperAdmin'],
      default: 'Admin',
    },
    ipAddress: {
      type: String,
    },
    userAgent: {
      type: String,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
    }
  },
  { timestamps: true }
);

// Auto-delete PUBLIC_ACCESS (public traffic) logs after 3 days via MongoDB TTL engine
logSchema.index(
  { createdAt: 1 },
  {
    expireAfterSeconds: 3 * 24 * 60 * 60,
    partialFilterExpression: { type: 'PUBLIC_ACCESS' },
    name: 'ttl_public_access_3d',
  }
);

// Auto-delete ADMIN_ACTIVITY logs after 90 days via MongoDB TTL engine
logSchema.index(
  { createdAt: 1 },
  {
    expireAfterSeconds: 90 * 24 * 60 * 60,
    partialFilterExpression: { type: 'ADMIN_ACTIVITY' },
    name: 'ttl_admin_activity_90d',
  }
);

// Compound index for instant paginated log queries by log type and role
logSchema.index({ type: 1, createdAt: -1 });
logSchema.index({ type: 1, adminRole: 1, createdAt: -1 });

export const SystemLog = mongoose.model('SystemLog', logSchema);

// Non-fatal index error listener for graceful index synchronization
SystemLog.on('index', async (err) => {
  if (
    err &&
    (err.code === 85 ||
      err.message?.includes('IndexOptionsConflict') ||
      err.message?.includes('already exists with different options'))
  ) {
    try {
      await SystemLog.collection.dropIndex('createdAt_1').catch(() => {});
      await SystemLog.createIndexes().catch(() => {});
    } catch (_) {}
  } else if (err) {
    console.warn('[SystemLog] Index sync notification (non-fatal):', err.message);
  }
});
