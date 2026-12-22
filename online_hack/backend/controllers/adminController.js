import mongoose from 'mongoose';
import Complaint from '../models/Complaint.js';
import User from '../models/User.js';
import Department from '../models/Department.js';
import RepairVerification from '../models/RepairVerification.js';
import { AppError } from '../middleware/errorHandler.js';
import { createNotification } from '../services/notificationService.js';
import { getGeminiConfigStatus } from '../services/aiService.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { getDuplicateRadiusMeters } from '../services/duplicateService.js';

export const getAdminStats = async (_req, res, next) => {
  try {
    const [
      totalComplaints,
      pendingComplaints,
      inProgressComplaints,
      resolvedComplaints,
      criticalIssues,
      totalCitizens,
      totalOfficers,
      pendingVerifications,
      resolutionAgg,
    ] = await Promise.all([
      Complaint.countDocuments(),
      Complaint.countDocuments({ status: 'Pending' }),
      Complaint.countDocuments({ status: 'In Progress' }),
      Complaint.countDocuments({ status: 'Resolved' }),
      Complaint.countDocuments({ severity: 'Critical', status: { $ne: 'Resolved' } }),
      User.countDocuments({ role: 'citizen' }),
      User.countDocuments({ role: 'officer', isActive: true }),
      RepairVerification.countDocuments({ adminDecision: 'Pending' }),
      Complaint.aggregate([
        { $match: { status: 'Resolved', resolvedAt: { $ne: null } } },
        {
          $project: {
            diffHours: {
              $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 1000 * 60 * 60],
            },
          },
        },
        {
          $group: {
            _id: null,
            avgHours: { $avg: '$diffHours' },
          },
        },
      ]),
    ]);

    const avgResolutionHours = resolutionAgg[0]?.avgHours
      ? Math.round(resolutionAgg[0].avgHours * 10) / 10
      : 0;

    res.json({
      success: true,
      stats: {
        totalComplaints,
        pendingComplaints,
        inProgressComplaints,
        resolvedComplaints,
        criticalIssues,
        avgResolutionHours,
        totalCitizens,
        totalOfficers,
        pendingVerifications,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminAnalytics = async (_req, res, next) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const [byCategory, bySeverity, byStatus, byDepartment, weeklyAgg, locationDocs] = await Promise.all([
      Complaint.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { _id: 0, name: '$_id', count: 1 } },
      ]),
      Complaint.aggregate([
        { $group: { _id: '$severity', count: { $sum: 1 } } },
        { $project: { _id: 0, name: '$_id', count: 1 } },
      ]),
      Complaint.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $project: { _id: 0, name: '$_id', count: 1 } },
      ]),
      Complaint.aggregate([
        {
          $group: {
            _id: '$department',
            total: { $sum: 1 },
            resolved: {
              $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
            },
            pending: {
              $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] },
            },
          },
        },
        { $sort: { total: -1 } },
        { $project: { _id: 0, name: '$_id', total: 1, resolved: 1, pending: 1 } },
      ]),
      Complaint.aggregate([
        { $match: { createdAt: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            reported: { $sum: 1 },
            resolved: {
              $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Complaint.find({}).select('address').lean(),
    ]);

    // Extract City / Area from genuine stored EXIF/reverse-geocoded addresses
    const extractArea = (addr) => {
      if (!addr || !String(addr).trim()) return 'Location Unverified';
      const parts = String(addr)
        .split(',')
        .map((p) => p.replace(/\b\d{6}\b/g, '').trim())
        .filter((p) => p && p.toLowerCase() !== 'india');
      // Drop state name at end if >= 2 parts remain
      const withoutState =
        parts.length >= 2 &&
        /^(tamil nadu|karnataka|kerala|maharashtra|delhi|telangana|andhra pradesh|gujarat|west bengal|rajasthan|uttar pradesh)$/i.test(
          parts[parts.length - 1]
        )
          ? parts.slice(0, -1)
          : parts;
      if (withoutState.length >= 1) {
        // Prefer city/town over a Plus Code like "Pp49+3q8"
        const nonPlus = withoutState.filter((p) => !/^[A-Z0-9]{4}\+[A-Z0-9]{2,4}$/i.test(p));
        if (nonPlus.length >= 2) {
          // For full Nominatim strings like "Nalattinputhur, Kovilpatti, Thoothukudi", pick city/town (Kovilpatti) or district
          return nonPlus[nonPlus.length - 2];
        }
        return nonPlus[nonPlus.length - 1] || withoutState[withoutState.length - 1];
      }
      return 'Location Unverified';
    };

    const locMap = new Map();
    for (const doc of locationDocs) {
      const area = extractArea(doc.address);
      locMap.set(area, (locMap.get(area) || 0) + 1);
    }
    const byLocation = Array.from(locMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // Build continuous 7-day trend array even for days with 0 complaints
    const weeklyMap = new Map(weeklyAgg.map((d) => [d._id, d]));
    const weeklyTrends = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(sevenDaysAgo);
      d.setDate(sevenDaysAgo.getDate() + i);
      const isoKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      const entry = weeklyMap.get(isoKey);
      weeklyTrends.push({
        date: isoKey,
        label,
        reported: entry?.reported || 0,
        resolved: entry?.resolved || 0,
      });
    }

    // Consistent order for severity and status series
    const severityOrder = ['Critical', 'High', 'Medium', 'Low'];
    const statusOrder = ['Pending', 'In Progress', 'Resolved'];

    const normalizedSeverity = severityOrder.map((sev) => ({
      name: sev,
      count: bySeverity.find((s) => s.name === sev)?.count || 0,
    }));

    const normalizedStatus = statusOrder.map((st) => ({
      name: st === 'Resolved' ? 'Rectified' : st,
      count: byStatus.find((s) => s.name === st)?.count || 0,
    }));

    res.json({
      success: true,
      analytics: {
        byCategory,
        bySeverity: normalizedSeverity,
        byStatus: normalizedStatus,
        byDepartment,
        byLocation,
        weeklyTrends,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getOfficers = async (_req, res, next) => {
  try {
    const officers = await User.find({ role: 'officer' })
      .select('-password')
      .sort({ createdAt: -1 })
      .lean();

    const officerIds = officers.map((o) => o._id);
    const counts = await Complaint.aggregate([
      { $match: { assignedOfficer: { $in: officerIds } } },
      {
        $group: {
          _id: '$assignedOfficer',
          assigned: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
          active: { $sum: { $cond: [{ $ne: ['$status', 'Resolved'] }, 1, 0] } },
        },
      },
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c]));

    const enriched = officers.map((officer) => {
      const stats = countMap.get(String(officer._id)) || {
        assigned: 0,
        resolved: 0,
        active: 0,
      };
      return {
        ...officer,
        workload: {
          assigned: stats.assigned,
          active: stats.active,
          resolved: stats.resolved,
        },
      };
    });

    res.json({
      success: true,
      officers: enriched,
    });
  } catch (error) {
    next(error);
  }
};

export const createOfficer = async (req, res, next) => {
  try {
    const { fullName, email, phone, password, departmentName } = req.body;
    if (!fullName || !email || !phone || !password || !departmentName) {
      throw new AppError(
        'Full name, email, phone, password, and department are required.',
        400
      );
    }
    if (String(password).length < 6) {
      throw new AppError('Password must be at least 6 characters long.', 400);
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError('A user with this email already exists.', 409);
    }

    const dept = await Department.findOne({ name: String(departmentName).trim() });

    const officer = await User.create({
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      password: String(password),
      role: 'officer',
      department: dept ? dept._id : null,
      departmentName: dept ? dept.name : String(departmentName).trim(),
    });

    res.status(201).json({
      success: true,
      message: `Officer account created for ${officer.fullName}.`,
      officer: officer.toSafeJSON(),
    });
  } catch (error) {
    next(error);
  }
};

export const getVerifications = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.decision && ['Pending', 'Approved', 'Rejected'].includes(req.query.decision)) {
      filter.adminDecision = req.query.decision;
    }

    const verifications = await RepairVerification.find(filter)
      .populate('complaint', 'complaintId category status severity address department')
      .populate('requestedBy', 'fullName role')
      .populate('reviewedBy', 'fullName role')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      verifications,
    });
  } catch (error) {
    next(error);
  }
};

export const reviewVerification = async (req, res, next) => {
  try {
    const { decision, reviewNotes, markResolved } = req.body;
    if (!['Approved', 'Rejected'].includes(decision)) {
      throw new AppError('Decision must be either Approved or Rejected.', 400);
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid verification ID.', 400);
    }

    const verification = await RepairVerification.findById(req.params.id);
    if (!verification) {
      throw new AppError('Repair verification record not found.', 404);
    }

    verification.adminDecision = decision;
    verification.reviewNotes = reviewNotes ? String(reviewNotes).trim() : '';
    verification.reviewedBy = req.user._id;
    verification.reviewedAt = new Date();
    await verification.save();

    const complaint = await Complaint.findById(verification.complaint);
    if (complaint) {
      if (decision === 'Approved' && markResolved !== false) {
        complaint.status = 'Resolved';
        complaint.resolvedAt = new Date();
      } else if (decision === 'Rejected' && complaint.status === 'Resolved') {
        complaint.status = 'In Progress';
        complaint.resolvedAt = null;
      }

      complaint.resolutionNotes.push({
        note: `Admin ${decision.toLowerCase()} repair verification.${verification.reviewNotes ? ` Note: ${verification.reviewNotes}` : ''}`,
        author: req.user._id,
        authorName: req.user.fullName,
        authorRole: req.user.role,
        statusAtTime: complaint.status,
      });
      await complaint.save();

      await createNotification({
        recipient: complaint.reportedBy,
        type: 'repair_verification',
        title: `Repair ${decision}: ${complaint.complaintId}`,
        message:
          decision === 'Approved'
            ? `An administrator approved the repair evidence and marked ${complaint.complaintId} as ${complaint.status}.`
            : `An administrator requested further work on ${complaint.complaintId}.`,
        complaint: complaint._id,
        complaintCode: complaint.complaintId,
      });
    }

    res.json({
      success: true,
      message: `Verification ${decision.toLowerCase()} successfully.`,
      verification,
    });
  } catch (error) {
    next(error);
  }
};

export const getSystemSettingsStatus = async (_req, res) => {
  res.json({
    success: true,
    settings: {
      ai: getGeminiConfigStatus(),
      storageMode: isCloudinaryConfigured() ? 'cloudinary' : 'local',
      duplicateRadiusMeters: getDuplicateRadiusMeters(),
      environment: process.env.NODE_ENV || 'development',
      dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    },
  });
};
