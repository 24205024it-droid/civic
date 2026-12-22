import mongoose from 'mongoose';
import Complaint from '../models/Complaint.js';
import Assignment from '../models/Assignment.js';
import User from '../models/User.js';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  SEVERITY_LEVELS,
  SEVERITY_PRIORITY_BASE,
} from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { persistUploadedImage, safeUnlink } from '../services/storageService.js';
import { resolveDepartment } from '../services/departmentService.js';
import { findPotentialDuplicates, getDuplicateRadiusMeters } from '../services/duplicateService.js';
import { createNotification, notifyAdmins } from '../services/notificationService.js';
import { escapeRegex, parseCoordinate } from '../utils/geo.js';

const findComplaintByIdentifier = async (identifier) => {
  const value = String(identifier || '').trim();
  if (!value) return null;

  let query;
  if (mongoose.Types.ObjectId.isValid(value) && /^[0-9a-fA-F]{24}$/.test(value)) {
    query = { _id: value };
  } else {
    query = { complaintId: value.toUpperCase() };
  }

  return Complaint.findOne(query)
    .populate('reportedBy', 'fullName email phone role')
    .populate('assignedOfficer', 'fullName email phone role departmentName')
    .populate('possibleDuplicateOf', 'complaintId category status severity');
};

const sanitizeComplaintForUser = (complaintDoc, user) => {
  const obj = typeof complaintDoc.toObject === 'function' ? complaintDoc.toObject() : { ...complaintDoc };
  const isOwner =
    user && obj.reportedBy && String(obj.reportedBy._id || obj.reportedBy) === String(user._id);
  const isPrivileged = user && (user.role === 'admin' || user.role === 'officer');

  // Protect citizen private contact info (email/phone) from other citizens
  if (!isPrivileged && !isOwner && obj.reportedBy && typeof obj.reportedBy === 'object') {
    obj.reportedBy = {
      _id: obj.reportedBy._id,
      fullName: obj.reportedBy.fullName,
    };
  }

  obj.hasSupported = Boolean(
    user && Array.isArray(obj.supportedBy) && obj.supportedBy.some((id) => String(id) === String(user._id))
  );
  return obj;
};

export const checkDuplicate = async (req, res, next) => {
  try {
    const { category, latitude, longitude, imageSha256 } = req.body;
    const lat = parseCoordinate(latitude, -90, 90);
    const lng = parseCoordinate(longitude, -180, 180);

    if (!category || !COMPLAINT_CATEGORIES.includes(category)) {
      throw new AppError('A valid issue category is required to check duplicates.', 400);
    }
    if (lat === null || lng === null) {
      throw new AppError('Valid latitude and longitude coordinates are required.', 400);
    }

    const radiusMeters = getDuplicateRadiusMeters();
    const matches = await findPotentialDuplicates({
      category,
      latitude: lat,
      longitude: lng,
      imageSha256: imageSha256 || null,
      radiusMeters,
    });

    res.json({
      success: true,
      radiusMeters,
      hasDuplicates: matches.length > 0,
      duplicates: matches,
    });
  } catch (error) {
    next(error);
  }
};

export const createComplaint = async (req, res, next) => {
  try {
    const {
      category,
      description,
      severity,
      confidence,
      priority,
      latitude,
      longitude,
      address,
      reportedAt,
      uploadedImage,
      aiAnalysis,
      userConfirmedCategory,
      possibleDuplicateOf,
    } = req.body;

    if (!category || !COMPLAINT_CATEGORIES.includes(category)) {
      safeUnlink(req.file?.path);
      throw new AppError('Please select a valid civic issue category.', 400);
    }
    if (!description || String(description).trim().length < 5) {
      safeUnlink(req.file?.path);
      throw new AppError('Please provide a description (at least 5 characters).', 400);
    }

    const lat = parseCoordinate(latitude, -90, 90);
    const lng = parseCoordinate(longitude, -180, 180);
    if (lat === null || lng === null) {
      safeUnlink(req.file?.path);
      throw new AppError('Valid GPS coordinates (latitude and longitude) are required.', 400);
    }

    let imageMeta = null;
    if (req.file) {
      imageMeta = await persistUploadedImage(req.file, 'civiceye/complaints');
    } else if (uploadedImage) {
      const parsedImg =
        typeof uploadedImage === 'string' ? JSON.parse(uploadedImage) : uploadedImage;
      if (!parsedImg?.url) {
        throw new AppError('Invalid uploaded image reference.', 400);
      }
      // Only accept local /uploads paths or https Cloudinary URLs
      if (
        !String(parsedImg.url).startsWith('/uploads/') &&
        !String(parsedImg.url).startsWith('https://')
      ) {
        throw new AppError('Invalid image URL format.', 400);
      }
      imageMeta = {
        url: parsedImg.url,
        publicId: parsedImg.publicId || null,
        storageType: parsedImg.storageType === 'cloudinary' ? 'cloudinary' : 'local',
        mimeType: parsedImg.mimeType || null,
        originalName: parsedImg.originalName || null,
        sha256: parsedImg.sha256 || null,
        uploadedAt: new Date(),
      };
    }

    if (!imageMeta) {
      throw new AppError('An issue photograph (JPG, JPEG, or PNG) is required.', 400);
    }

    let parsedAi = null;
    if (aiAnalysis) {
      parsedAi = typeof aiAnalysis === 'string' ? JSON.parse(aiAnalysis) : aiAnalysis;
    }

    const normalizedSeverity = SEVERITY_LEVELS.includes(severity)
      ? severity
      : SEVERITY_LEVELS.includes(parsedAi?.severity)
        ? parsedAi.severity
        : 'Medium';

    const parsedPriority = Number(priority ?? parsedAi?.priority);
    const finalPriority = Number.isFinite(parsedPriority)
      ? Math.max(0, Math.min(100, Math.round(parsedPriority)))
      : SEVERITY_PRIORITY_BASE[normalizedSeverity] || 50;

    const parsedConfidence =
      confidence !== undefined && confidence !== '' && confidence !== null
        ? Number(confidence)
        : parsedAi?.confidence !== undefined
          ? Number(parsedAi.confidence)
          : null;
    const finalConfidence =
      parsedConfidence !== null && Number.isFinite(parsedConfidence)
        ? Math.max(0, Math.min(100, Math.round(parsedConfidence)))
        : null;

    const dept = await resolveDepartment(category, { isCategory: true });

    // Auto-route directly to matching department's active officer, or fallback to sole active officer
    let matchedOfficer = await User.findOne({
      role: 'officer',
      isActive: true,
      departmentName: dept.name,
    })
      .select('_id fullName departmentName')
      .lean();

    if (!matchedOfficer) {
      matchedOfficer = await User.findOne({ role: 'officer', isActive: true })
        .select('_id fullName departmentName')
        .lean();
    }

    let duplicateRef = null;
    if (possibleDuplicateOf && mongoose.Types.ObjectId.isValid(possibleDuplicateOf)) {
      duplicateRef = possibleDuplicateOf;
    }

    const complaint = await Complaint.create({
      reportedBy: req.user._id,
      category,
      description: String(description).trim(),
      image: imageMeta,
      severity: normalizedSeverity,
      confidence: parsedAi?.analyzed || parsedAi?.model ? finalConfidence : null,
      priority: finalPriority,
      aiAnalysis: parsedAi?.model
        ? {
            analyzed: true,
            model: String(parsedAi.model),
            predictedCategory: parsedAi.category || null,
            predictedDescription: parsedAi.description || null,
            predictedSeverity: parsedAi.severity || null,
            confidence: finalConfidence,
            priority: Number.isFinite(Number(parsedAi.priority))
              ? Math.max(0, Math.min(100, Math.round(Number(parsedAi.priority))))
              : finalPriority,
            recommendedDepartment: parsedAi.department || dept.name,
            reason: parsedAi.reason || null,
            userConfirmedCategory: Boolean(
              userConfirmedCategory === true || userConfirmedCategory === 'true'
            ),
            analyzedAt: new Date(),
          }
        : {
            analyzed: false,
            userConfirmedCategory: false,
          },
      department: dept.name,
      departmentRef: dept.ref,
      location: {
        latitude: lat,
        longitude: lng,
        coordinates: [lng, lat],
        type: 'Point',
      },
      address: address ? String(address).trim() : '',
      reportedAt: reportedAt ? new Date(reportedAt) : new Date(),
      status: 'Pending',
      assignedOfficer: matchedOfficer ? matchedOfficer._id : null,
      possibleDuplicateOf: duplicateRef,
    });

    if (matchedOfficer) {
      await Assignment.create({
        complaint: complaint._id,
        officer: matchedOfficer._id,
        department: dept.name,
        departmentRef: dept.ref,
        assignedBy: req.user._id,
        notes: 'Automatically routed from Citizen submission to department officer.',
        isActive: true,
      });

      await createNotification({
        recipient: matchedOfficer._id,
        type: 'officer_assigned',
        title: `New Citizen Issue: ${complaint.complaintId}`,
        message: `${req.user.fullName} submitted a ${complaint.category} issue at ${complaint.address || 'reported GPS location'}.`,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
      });
    }

    await createNotification({
      recipient: req.user._id,
      type: 'complaint_created',
      title: `Complaint ${complaint.complaintId} Submitted`,
      message: `Your ${complaint.category} report has been routed to ${complaint.department} with ${complaint.severity} severity.`,
      complaint: complaint._id,
      complaintCode: complaint.complaintId,
    });

    await notifyAdmins({
      type: 'complaint_created',
      title: `New ${complaint.severity} Issue: ${complaint.complaintId}`,
      message: `${req.user.fullName} reported a ${complaint.category} issue routed to ${complaint.department}.`,
      complaint: complaint._id,
      complaintCode: complaint.complaintId,
    });

    const populated = await findComplaintByIdentifier(complaint._id);

    res.status(201).json({
      success: true,
      message: `Complaint ${complaint.complaintId} submitted successfully.`,
      complaint: sanitizeComplaintForUser(populated, req.user),
    });
  } catch (error) {
    safeUnlink(req.file?.path);
    next(error);
  }
};

export const getComplaints = async (req, res, next) => {
  try {
    const {
      category,
      severity,
      department,
      status,
      search,
      assignedToMe,
      page = 1,
      limit = 50,
    } = req.query;

    const filter = {};

    if (category && COMPLAINT_CATEGORIES.includes(category)) {
      filter.category = category;
    }
    if (severity && SEVERITY_LEVELS.includes(severity)) {
      filter.severity = severity;
    }
    if (department) {
      filter.department = String(department).trim();
    }
    if (status && COMPLAINT_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (assignedToMe === 'true' && req.user.role === 'officer') {
      if (req.query.includeUnassigned === 'true') {
        filter.$or = [
          { assignedOfficer: req.user._id },
          { assignedOfficer: null },
        ];
      } else {
        filter.assignedOfficer = req.user._id;
      }
    }
    if (req.query.reportedByMe === 'true') {
      filter.reportedBy = req.user._id;
    }
    if (search) {
      const safe = escapeRegex(String(search).trim());
      filter.$or = [
        { complaintId: { $regex: safe, $options: 'i' } },
        { category: { $regex: safe, $options: 'i' } },
        { description: { $regex: safe, $options: 'i' } },
        { address: { $regex: safe, $options: 'i' } },
        { department: { $regex: safe, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [complaints, total] = await Promise.all([
      Complaint.find(filter)
        .populate('reportedBy', 'fullName email phone role')
        .populate('assignedOfficer', 'fullName email phone departmentName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Complaint.countDocuments(filter),
    ]);

    res.json({
      success: true,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      complaints: complaints.map((c) => sanitizeComplaintForUser(c, req.user)),
    });
  } catch (error) {
    next(error);
  }
};

export const getMyComplaints = async (req, res, next) => {
  try {
    const filter = { reportedBy: req.user._id };
    if (req.query.status && COMPLAINT_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.category && COMPLAINT_CATEGORIES.includes(req.query.category)) {
      filter.category = req.query.category;
    }

    const complaints = await Complaint.find(filter)
      .populate('reportedBy', 'fullName email phone')
      .populate('assignedOfficer', 'fullName email departmentName')
      .sort({ createdAt: -1 });

    const counts = {
      total: 0,
      pending: 0,
      inProgress: 0,
      resolved: 0,
    };

    const allMine = await Complaint.find({ reportedBy: req.user._id }).select('status').lean();
    counts.total = allMine.length;
    for (const c of allMine) {
      if (c.status === 'Pending') counts.pending += 1;
      else if (c.status === 'In Progress') counts.inProgress += 1;
      else if (c.status === 'Resolved') counts.resolved += 1;
    }

    res.json({
      success: true,
      counts,
      complaints: complaints.map((c) => sanitizeComplaintForUser(c, req.user)),
    });
  } catch (error) {
    next(error);
  }
};

export const getComplaintById = async (req, res, next) => {
  try {
    const complaint = await findComplaintByIdentifier(req.params.id);
    if (!complaint) {
      throw new AppError('Complaint not found.', 404);
    }

    res.json({
      success: true,
      complaint: sanitizeComplaintForUser(complaint, req.user),
    });
  } catch (error) {
    next(error);
  }
};

export const updateComplaintStatus = async (req, res, next) => {
  try {
    const { status, note } = req.body;
    const complaint = await Complaint.findOne(
      mongoose.Types.ObjectId.isValid(req.params.id) && /^[0-9a-fA-F]{24}$/.test(req.params.id)
        ? { _id: req.params.id }
        : { complaintId: String(req.params.id).toUpperCase() }
    );

    if (!complaint) {
      safeUnlink(req.file?.path);
      throw new AppError('Complaint not found.', 404);
    }

    // Officers can review, acknowledge, and save status updates on any genuine Citizen-submitted ticket
    if (req.user.role === 'officer') {
      complaint.assignedOfficer = req.user._id;
    }

    if (status && !COMPLAINT_STATUSES.includes(status)) {
      safeUnlink(req.file?.path);
      throw new AppError(`Invalid status. Must be one of: ${COMPLAINT_STATUSES.join(', ')}.`, 400);
    }

    const previousStatus = complaint.status;
    if (status) {
      complaint.status = status;
      if (status === 'Resolved' && !complaint.resolvedAt) {
        complaint.resolvedAt = new Date();
      } else if (status !== 'Resolved') {
        complaint.resolvedAt = null;
      }
    }

    if (req.file) {
      const afterMeta = await persistUploadedImage(req.file, 'civiceye/repairs');
      complaint.afterImage = afterMeta;
    }

    const displayStatus = complaint.status === 'Resolved' ? 'Rectified' : complaint.status;

    if (note && String(note).trim()) {
      complaint.resolutionNotes.push({
        note: String(note).trim(),
        author: req.user._id,
        authorName: req.user.fullName,
        authorRole: req.user.role,
        statusAtTime: complaint.status,
      });
    } else if (status) {
      complaint.resolutionNotes.push({
        note: `Status updated to ${displayStatus} by Officer ${req.user.fullName}.`,
        author: req.user._id,
        authorName: req.user.fullName,
        authorRole: req.user.role,
        statusAtTime: complaint.status,
      });
    }

    await complaint.save();

    const locationLabel = complaint.address || 'Location Unverified';
    const noteSuffix = note && String(note).trim() ? ` Note: ${String(note).trim()}` : '';

    // Always notify the submitting Citizen on Officer/Admin Save Status
    await createNotification({
      recipient: complaint.reportedBy,
      type: 'status_updated',
      title: `Ticket #${complaint.complaintId} updated to ${displayStatus}`,
      message: `Update on Ticket #${complaint.complaintId} (${complaint.category}): Your issue at ${locationLabel} has been updated to ${displayStatus} by Officer ${req.user.fullName}.${noteSuffix}`,
      complaint: complaint._id,
      complaintCode: complaint.complaintId,
    });

    if (status && status !== previousStatus && req.user.role === 'officer') {
      await notifyAdmins({
        type: 'status_updated',
        title: `${complaint.complaintId} marked ${displayStatus}`,
        message: `Officer ${req.user.fullName} updated ${complaint.complaintId} to ${displayStatus}.`,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
      });
    }

    const populated = await findComplaintByIdentifier(complaint._id);
    const citizenName = populated?.reportedBy?.fullName || 'Citizen';

    res.json({
      success: true,
      message: `Status updated and notification sent to ${citizenName}.`,
      citizenName,
      complaint: sanitizeComplaintForUser(populated, req.user),
    });
  } catch (error) {
    safeUnlink(req.file?.path);
    next(error);
  }
};

export const updateComplaintDepartment = async (req, res, next) => {
  try {
    const { department } = req.body;
    if (!department || !String(department).trim()) {
      throw new AppError('Department name is required.', 400);
    }

    const complaint = await Complaint.findOne(
      mongoose.Types.ObjectId.isValid(req.params.id) && /^[0-9a-fA-F]{24}$/.test(req.params.id)
        ? { _id: req.params.id }
        : { complaintId: String(req.params.id).toUpperCase() }
    );

    if (!complaint) {
      throw new AppError('Complaint not found.', 404);
    }

    const resolved = await resolveDepartment(String(department).trim());
    complaint.department = resolved.name;
    complaint.departmentRef = resolved.ref;
    complaint.resolutionNotes.push({
      note: `Department reassigned to ${resolved.name}.`,
      author: req.user._id,
      authorName: req.user.fullName,
      authorRole: req.user.role,
      statusAtTime: complaint.status,
    });

    await complaint.save();

    await createNotification({
      recipient: complaint.reportedBy,
      type: 'department_updated',
      title: `${complaint.complaintId} Routed to ${resolved.name}`,
      message: `An administrator updated the assigned municipal department to ${resolved.name}.`,
      complaint: complaint._id,
      complaintCode: complaint.complaintId,
    });

    const populated = await findComplaintByIdentifier(complaint._id);

    res.json({
      success: true,
      message: `Department updated to ${resolved.name}.`,
      complaint: sanitizeComplaintForUser(populated, req.user),
    });
  } catch (error) {
    next(error);
  }
};

export const assignOfficerToComplaint = async (req, res, next) => {
  try {
    const { officerId, notes } = req.body;
    if (!officerId || !mongoose.Types.ObjectId.isValid(officerId)) {
      throw new AppError('A valid officer ID is required.', 400);
    }

    const [complaint, officer] = await Promise.all([
      Complaint.findOne(
        mongoose.Types.ObjectId.isValid(req.params.id) && /^[0-9a-fA-F]{24}$/.test(req.params.id)
          ? { _id: req.params.id }
          : { complaintId: String(req.params.id).toUpperCase() }
      ),
      User.findOne({ _id: officerId, role: 'officer', isActive: true }),
    ]);

    if (!complaint) throw new AppError('Complaint not found.', 404);
    if (!officer) throw new AppError('Active officer account not found.', 404);

    // Deactivate previous assignment records for this complaint
    await Assignment.updateMany({ complaint: complaint._id, isActive: true }, { isActive: false });

    const deptName = officer.departmentName || complaint.department;
    const dept = await resolveDepartment(deptName);

    complaint.assignedOfficer = officer._id;
    complaint.department = dept.name;
    complaint.departmentRef = dept.ref;
    complaint.resolutionNotes.push({
      note: notes
        ? `Assigned to officer ${officer.fullName} (${dept.name}). Note: ${String(notes).trim()}`
        : `Assigned to officer ${officer.fullName} (${dept.name}).`,
      author: req.user._id,
      authorName: req.user.fullName,
      authorRole: req.user.role,
      statusAtTime: complaint.status,
    });

    await complaint.save();

    await Assignment.create({
      complaint: complaint._id,
      officer: officer._id,
      department: dept.name,
      departmentRef: dept.ref,
      assignedBy: req.user._id,
      notes: notes ? String(notes).trim() : '',
      isActive: true,
    });

    await Promise.all([
      createNotification({
        recipient: officer._id,
        type: 'officer_assigned',
        title: `New Assignment: ${complaint.complaintId}`,
        message: `You have been assigned a ${complaint.severity} ${complaint.category} issue at ${complaint.address || 'reported GPS location'}.`,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
      }),
      createNotification({
        recipient: complaint.reportedBy,
        type: 'officer_assigned',
        title: `Officer Assigned to ${complaint.complaintId}`,
        message: `${officer.fullName} (${dept.name}) has been assigned to investigate your complaint.`,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
      }),
    ]);

    const populated = await findComplaintByIdentifier(complaint._id);

    res.json({
      success: true,
      message: `Officer ${officer.fullName} assigned to ${complaint.complaintId}.`,
      complaint: sanitizeComplaintForUser(populated, req.user),
    });
  } catch (error) {
    next(error);
  }
};

export const supportComplaint = async (req, res, next) => {
  try {
    const complaint = await Complaint.findOne(
      mongoose.Types.ObjectId.isValid(req.params.id) && /^[0-9a-fA-F]{24}$/.test(req.params.id)
        ? { _id: req.params.id }
        : { complaintId: String(req.params.id).toUpperCase() }
    );

    if (!complaint) {
      throw new AppError('Complaint not found.', 404);
    }

    const userIdStr = String(req.user._id);
    const alreadySupported = complaint.supportedBy.some((id) => String(id) === userIdStr);

    if (alreadySupported) {
      return res.json({
        success: true,
        alreadySupported: true,
        message: `You have already supported complaint ${complaint.complaintId}.`,
        supportCount: complaint.supportCount,
      });
    }

    complaint.supportedBy.push(req.user._id);
    complaint.supportCount = complaint.supportedBy.length;
    await complaint.save();

    if (String(complaint.reportedBy) !== userIdStr) {
      await createNotification({
        recipient: complaint.reportedBy,
        type: 'complaint_supported',
        title: `Citizen Supported ${complaint.complaintId}`,
        message: `${req.user.fullName} supported your ${complaint.category} report (${complaint.supportCount} total supports).`,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
      });
    }

    res.json({
      success: true,
      alreadySupported: false,
      message: `Thank you for supporting complaint ${complaint.complaintId}.`,
      supportCount: complaint.supportCount,
      complaintId: complaint.complaintId,
    });
  } catch (error) {
    next(error);
  }
};

export const acknowledgeComplaint = async (req, res, next) => {
  try {
    const complaint = await Complaint.findOne(
      mongoose.Types.ObjectId.isValid(req.params.id) && /^[0-9a-fA-F]{24}$/.test(req.params.id)
        ? { _id: req.params.id }
        : { complaintId: String(req.params.id).toUpperCase() }
    );

    if (!complaint) {
      throw new AppError('Complaint not found.', 404);
    }

    if (req.user.role === 'officer') {
      complaint.assignedOfficer = req.user._id;
    }

    complaint.status = 'In Progress';
    const noteText =
      req.body?.note && String(req.body.note).trim()
        ? String(req.body.note).trim()
        : `Officer ${req.user.fullName} acknowledged and verified the issue. Status updated to In Progress.`;

    complaint.resolutionNotes.push({
      note: noteText,
      author: req.user._id,
      authorName: req.user.fullName,
      authorRole: req.user.role,
      statusAtTime: 'In Progress',
    });

    await complaint.save();

    const locationLabel = complaint.address || 'Location Unverified';
    await createNotification({
      recipient: complaint.reportedBy,
      type: 'status_updated',
      title: `Ticket #${complaint.complaintId} marked as In Progress`,
      message: `Update on Ticket #${complaint.complaintId} (${complaint.category}): Your issue at ${locationLabel} has been marked as In Progress by Officer ${req.user.fullName}.`,
      complaint: complaint._id,
      complaintCode: complaint.complaintId,
    });

    const populated = await findComplaintByIdentifier(complaint._id);
    const citizenName = populated?.reportedBy?.fullName || 'Citizen';
    res.json({
      success: true,
      message: `Status saved and notification sent to ${citizenName}.`,
      citizenName,
      complaint: sanitizeComplaintForUser(populated, req.user),
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicOverviewStats = async (_req, res, next) => {
  try {
    const [total, resolved, inProgress, pending, departmentsCount] = await Promise.all([
      Complaint.countDocuments(),
      Complaint.countDocuments({ status: 'Resolved' }),
      Complaint.countDocuments({ status: 'In Progress' }),
      Complaint.countDocuments({ status: 'Pending' }),
      mongoose.model('Department').countDocuments({ isActive: true }),
    ]);

    res.json({
      success: true,
      stats: {
        totalComplaints: total,
        resolvedComplaints: resolved,
        inProgressComplaints: inProgress,
        pendingComplaints: pending,
        departments: departmentsCount,
      },
    });
  } catch (error) {
    next(error);
  }
};
