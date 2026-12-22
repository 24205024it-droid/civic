import mongoose from 'mongoose';
import Complaint from '../models/Complaint.js';
import RepairVerification from '../models/RepairVerification.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  analyzeIssueImage,
  getGeminiConfigStatus,
  verifyRepairImages,
} from '../services/aiService.js';
import { analyzeIssueImageLocally } from '../services/localVisionService.js';
import { extractGeotagFromImageOverlay } from '../services/geotagOcrService.js';
import {
  loadImageAsBase64,
  persistUploadedImage,
  safeUnlink,
} from '../services/storageService.js';
import { notifyAdmins } from '../services/notificationService.js';

export const getAIStatus = async (_req, res) => {
  const status = getGeminiConfigStatus();
  res.json({
    success: true,
    ...status,
  });
};

export const extractLocationFromImage = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Please upload a JPG, JPEG, or PNG image.', 400);
    }

    const geotag = await extractGeotagFromImageOverlay(req.file.path);
    safeUnlink(req.file.path);

    res.json({
      success: true,
      geotag,
    });
  } catch (error) {
    safeUnlink(req.file?.path);
    next(error);
  }
};

export const analyzeImage = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Please upload a JPG, JPEG, or PNG image for AI analysis.', 400);
    }

    const config = getGeminiConfigStatus();
    let analysis = null;
    let message = 'Image analyzed successfully with Gemini Vision.';

    if (config.configured) {
      try {
        analysis = await analyzeIssueImage({
          filePath: req.file.path,
          mimeType: req.file.mimetype,
        });
        analysis.engine = 'gemini';
      } catch (geminiError) {
        console.warn(`[AI] Gemini unavailable (${geminiError.code || 'ERROR'}): ${geminiError.message}. Falling back to local CV analyzer.`);
        const fallbackNote =
          geminiError.code === 'AI_BILLING_REQUIRED'
            ? 'Gemini API returned HTTP 403 (free tier/billing unavailable for current project). Analyzed instantly using the built-in local CivicEye CV analyzer.'
            : 'Gemini Vision was unavailable. Analyzed instantly using the built-in local CivicEye CV analyzer.';
        analysis = await analyzeIssueImageLocally({
          filePath: req.file.path,
          originalName: req.file.originalname,
          fallbackNote,
        });
        message = 'Image analyzed successfully using Local CivicEye CV AI.';
      }
    } else {
      analysis = await analyzeIssueImageLocally({
        filePath: req.file.path,
        originalName: req.file.originalname,
        fallbackNote:
          'GEMINI_API_KEY is not configured. Analyzed instantly using the built-in local CivicEye CV analyzer.',
      });
      message = 'Image analyzed successfully using Local CivicEye CV AI.';
    }

    const savedImage = await persistUploadedImage(req.file, 'civiceye/complaints');

    res.json({
      success: true,
      message,
      analysis,
      uploadedImage: savedImage,
    });
  } catch (error) {
    safeUnlink(req.file?.path);
    next(error);
  }
};

export const verifyRepair = async (req, res, next) => {
  try {
    const { complaintId } = req.body;
    if (!complaintId) {
      if (req.files) {
        Object.values(req.files).flat().forEach((f) => safeUnlink(f.path));
      }
      throw new AppError('complaintId is required for repair verification.', 400);
    }

    const query =
      mongoose.Types.ObjectId.isValid(complaintId) && /^[0-9a-fA-F]{24}$/.test(complaintId)
        ? { _id: complaintId }
        : { complaintId: String(complaintId).toUpperCase() };

    const complaint = await Complaint.findOne(query);
    if (!complaint) {
      if (req.files) {
        Object.values(req.files).flat().forEach((f) => safeUnlink(f.path));
      }
      throw new AppError('Complaint not found.', 404);
    }

    // Officers can only verify repairs for their assigned complaints
    if (
      req.user.role === 'officer' &&
      (!complaint.assignedOfficer || String(complaint.assignedOfficer) !== String(req.user._id))
    ) {
      if (req.files) {
        Object.values(req.files).flat().forEach((f) => safeUnlink(f.path));
      }
      throw new AppError('Officers can only run verification on assigned complaints.', 403);
    }

    const uploadedAfterFile = req.files?.afterImage?.[0] || null;
    if (uploadedAfterFile) {
      complaint.afterImage = await persistUploadedImage(uploadedAfterFile, 'civiceye/repairs');
      await complaint.save();
    }

    if (!complaint.afterImage?.url) {
      throw new AppError(
        'Please upload an after-repair photograph before running AI verification.',
        400
      );
    }

    const [beforeImage, afterImage] = await Promise.all([
      loadImageAsBase64(complaint.image),
      loadImageAsBase64(complaint.afterImage),
    ]);

    const result = await verifyRepairImages({
      beforeImage,
      afterImage,
      category: complaint.category,
      description: complaint.description,
      address: complaint.address,
    });

    const verification = await RepairVerification.create({
      complaint: complaint._id,
      complaintCode: complaint.complaintId,
      beforeImageUrl: complaint.image.url,
      afterImageUrl: complaint.afterImage.url,
      originalIssue: result.original_issue,
      visibleImprovement: result.visible_improvement,
      verificationStatus: result.verification_status,
      confidence: result.confidence,
      recommendation: result.recommendation,
      model: result.model,
      requestedBy: req.user._id,
      adminDecision: 'Pending',
    });

    await notifyAdmins({
      type: 'repair_verification',
      title: `Repair Verification Ready: ${complaint.complaintId}`,
      message: `AI assessed "${result.verification_status}" (${result.confidence}% confidence). Awaiting human admin approval.`,
      complaint: complaint._id,
      complaintCode: complaint.complaintId,
    });

    res.status(201).json({
      success: true,
      message: 'Repair verification completed. Awaiting administrator review.',
      result,
      verification,
      complaintAfterImage: complaint.afterImage,
    });
  } catch (error) {
    if (req.files) {
      Object.values(req.files).flat().forEach((f) => safeUnlink(f.path));
    }
    next(error);
  }
};
