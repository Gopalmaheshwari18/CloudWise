import mongoose from 'mongoose';

const workloadSchema = new mongoose.Schema(
  {
    appName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    users: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'users must be a whole integer of at least 1.',
      },
    },
    appType: {
      type: String,
      required: true,
      enum: ['ready_made', 'custom'],
    },
    requiresOsControl: {
      type: Boolean,
      required: true,
    },
    dataMustStayOnCampus: {
      type: Boolean,
      required: true,
    },
    sharedAcrossInstitutions: {
      type: Boolean,
      required: true,
    },
    nonSensitivePublicCloud: {
      type: Boolean,
      required: true,
    },
    storageGb: {
      type: Number,
      required: true,
      min: 0,
    },
    monthlyTransferGb: {
      type: Number,
      required: true,
      min: 0,
    },
    hourlyRps: {
      type: [Number],
      required: true,
      validate: {
        validator(arr) {
          return (
            Array.isArray(arr) &&
            arr.length === 24 &&
            arr.every((val) => typeof val === 'number' && Number.isFinite(val) && val >= 0)
          );
        },
        message: 'hourlyRps must contain exactly 24 non-negative numbers.',
      },
    },
  },
  { _id: false }
);

const scenarioSchema = new mongoose.Schema(
  {
    scenarioName: {
      type: String,
      required: [true, 'scenarioName is required.'],
      trim: true,
      minlength: [1, 'scenarioName cannot be empty.'],
      maxlength: [120, 'scenarioName must be 120 characters or fewer.'],
    },
    workload: {
      type: workloadSchema,
      required: true,
    },
    recommendations: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    costComparison: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    elasticity: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient newest-first listing of saved scenarios
scenarioSchema.index({ createdAt: -1 });

export const Scenario =
  mongoose.models.Scenario || mongoose.model('Scenario', scenarioSchema);
