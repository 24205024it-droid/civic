import mongoose from 'mongoose';
import { VERIFICATION_STATUSES } from '../config/constants.js';

const repairVerificationSchema = new mongoose.Schema(
  {
    complaint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      required: true,
      index: true,
    },
    complaintCode: {
      type: String,
      required: true,
    },
    beforeImageUrl: {
      type: String,
      required: true,
    },
    afterImageUrl: {
      type: String,
      required: true,
    },
    originalIssue: {
      type: String,
      required: true,
      trim: true,
    },
    visibleImprovement: {
      type: String,
      required: true,
      trim: true,
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      required: true,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    recommendation: {
      type: String,
      required: true,
      trim: true,
    },
    model: {
      type: String,
      default: null,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    adminDecision: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected'],
      default: 'Pending',
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const RepairVerification = mongoose.model('RepairVerification', repairVerificationSchema);

export default RepairVerification;
