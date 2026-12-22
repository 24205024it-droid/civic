import Department from '../models/Department.js';
import Complaint from '../models/Complaint.js';
import User from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';

export const getDepartments = async (_req, res, next) => {
  try {
    const departments = await Department.find({ isActive: true }).sort({ name: 1 }).lean();

    const [complaintStats, officerCounts] = await Promise.all([
      Complaint.aggregate([
        {
          $group: {
            _id: '$department',
            total: { $sum: 1 },
            pending: { $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] } },
            inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
            resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
          },
        },
      ]),
      User.aggregate([
        { $match: { role: 'officer', isActive: true } },
        { $group: { _id: '$departmentName', count: { $sum: 1 } } },
      ]),
    ]);

    const cMap = new Map(complaintStats.map((c) => [c._id, c]));
    const oMap = new Map(officerCounts.map((o) => [o._id, o.count]));

    const enriched = departments.map((dept) => ({
      ...dept,
      stats: {
        total: cMap.get(dept.name)?.total || 0,
        pending: cMap.get(dept.name)?.pending || 0,
        inProgress: cMap.get(dept.name)?.inProgress || 0,
        resolved: cMap.get(dept.name)?.resolved || 0,
        officers: oMap.get(dept.name) || 0,
      },
    }));

    res.json({
      success: true,
      departments: enriched,
    });
  } catch (error) {
    next(error);
  }
};

export const createDepartment = async (req, res, next) => {
  try {
    const { name, code, description, contactEmail, categories } = req.body;
    if (!name || !code) {
      throw new AppError('Department name and code are required.', 400);
    }

    const department = await Department.create({
      name: String(name).trim(),
      code: String(code).trim().toUpperCase(),
      description: description ? String(description).trim() : '',
      contactEmail: contactEmail ? String(contactEmail).trim().toLowerCase() : '',
      categories: Array.isArray(categories) ? categories : [],
    });

    res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      department,
    });
  } catch (error) {
    next(error);
  }
};

export const updateDepartment = async (req, res, next) => {
  try {
    const { description, contactEmail, categories } = req.body;
    const dept = await Department.findByIdAndUpdate(
      req.params.id,
      {
        ...(description !== undefined ? { description: String(description).trim() } : {}),
        ...(contactEmail !== undefined ? { contactEmail: String(contactEmail).trim().toLowerCase() } : {}),
        ...(Array.isArray(categories) ? { categories } : {}),
      },
      { new: true, runValidators: true }
    );

    if (!dept) {
      throw new AppError('Department not found.', 404);
    }

    res.json({
      success: true,
      message: 'Department updated.',
      department: dept,
    });
  } catch (error) {
    next(error);
  }
};
