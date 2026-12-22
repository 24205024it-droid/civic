import mongoose from 'mongoose';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  SEVERITY_LEVELS,
} from '../config/constants.js';
import Counter from './Counter.js';

const resolutionNoteSchema = new mongoose.Schema(
  {
    note: { type: String, required: true, trim: true, maxlength: 1000 },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, required: true },
    statusAtTime: { type: String, enum: COMPLAINT_STATUSES },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const imageMetadataSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: null },
    storageType: { type: String, enum: ['local', 'cloudinary'], default: 'local' },
    mimeType: { type: String, default: null },
    originalName: { type: String, default: null },
    sha256: { type: String, default: null },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
      type: String,
      unique: true,
      index: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: [true, 'Issue category is required'],
      enum: COMPLAINT_CATEGORIES,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    image: {
      type: imageMetadataSchema,
      required: [true, 'Issue photograph is required'],
    },
    afterImage: {
      type: imageMetadataSchema,
      default: null,
    },
    severity: {
      type: String,
      enum: SEVERITY_LEVELS,
      default: 'Medium',
      index: true,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    priority: {
      type: Number,
      min: 0,
      max: 100,
      default: 50,
      index: true,
    },
    aiAnalysis: {
      analyzed: { type: Boolean, default: false },
      model: { type: String, default: null },
      predictedCategory: { type: String, default: null },
      predictedDescription: { type: String, default: null },
      predictedSeverity: { type: String, default: null },
      confidence: { type: Number, min: 0, max: 100, default: null },
      priority: { type: Number, min: 0, max: 100, default: null },
      recommendedDepartment: { type: String, default: null },
      reason: { type: String, default: null },
      userConfirmedCategory: { type: Boolean, default: false },
      analyzedAt: { type: Date, default: null },
    },
    department: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    departmentRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        // [longitude, latitude] for GeoJSON 2dsphere index
        type: [Number],
        required: true,
      },
      latitude: {
        type: Number,
        required: [true, 'Latitude is required'],
        min: -90,
        max: 90,
      },
      longitude: {
        type: Number,
        required: [true, 'Longitude is required'],
        min: -180,
        max: 180,
      },
    },
    address: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    reportedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: COMPLAINT_STATUSES,
      default: 'Pending',
      index: true,
    },
    supportedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    supportCount: {
      type: Number,
      default: 0,
    },
    possibleDuplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      default: null,
    },
    assignedOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    resolutionNotes: {
      type: [resolutionNoteSchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

complaintSchema.index({ 'location.coordinates': '2dsphere' });
complaintSchema.index({ status: 1, severity: 1, createdAt: -1 });
complaintSchema.index({ department: 1, status: 1 });
complaintSchema.index({ category: 1, status: 1 });

complaintSchema.pre('validate', function (next) {
  if (
    this.location &&
    typeof this.location.latitude === 'number' &&
    typeof this.location.longitude === 'number'
  ) {
    this.location.type = 'Point';
    this.location.coordinates = [this.location.longitude, this.location.latitude];
  }
  next();
});

complaintSchema.pre('save', async function (next) {
  if (!this.complaintId) {
    const seq = await Counter.nextSequence('complaintId');
    this.complaintId = `CIV-${seq}`;
  }
  if (Array.isArray(this.supportedBy)) {
    this.supportCount = this.supportedBy.length;
  }
  next();
});

const Complaint = mongoose.model('Complaint', complaintSchema);

export default Complaint;
