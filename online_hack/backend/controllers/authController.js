import User from '../models/User.js';
import Department from '../models/Department.js';
import { signToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { DEMO_ACCOUNTS, isDemoAuthEnabled } from '../config/constants.js';

export const register = async (req, res, next) => {
  try {
    const { fullName, email, phone, password, confirmPassword, role } = req.body;

    const normalizedFullName = String(fullName || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const normalizedPassword = String(password || '').trim();
    const normalizedConfirm =
      confirmPassword !== undefined ? String(confirmPassword).trim() : undefined;

    if (!normalizedFullName || !normalizedEmail || !normalizedPassword) {
      throw new AppError('Full name, email address, and password are required.', 400);
    }
    if (normalizedConfirm !== undefined && normalizedPassword !== normalizedConfirm) {
      throw new AppError('Passwords do not match.', 400);
    }
    if (normalizedPassword.length < 6) {
      throw new AppError('Password must be at least 6 characters long.', 400);
    }

    // Strictly whitelist public registration roles to Citizen and Officer only
    const requestedRole = String(role || 'citizen').trim().toLowerCase();
    if (!['citizen', 'officer'].includes(requestedRole)) {
      throw new AppError('Role must be either Citizen or Officer. Admin cannot be registered publicly.', 400);
    }

    const fixedAdminEmail = (process.env.ADMIN_EMAIL || 'admin@civicportal.gov.in').trim().toLowerCase();
    if (normalizedEmail === fixedAdminEmail) {
      throw new AppError('This email address is reserved for the system administrator.', 403);
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError('An account with this email address already exists. Please sign in.', 409);
    }

    let department = null;
    let departmentName = null;
    if (requestedRole === 'officer') {
      const dept = await Department.findOne({ name: 'Sanitation Department' }) || await Department.findOne({});
      department = dept ? dept._id : null;
      departmentName = dept ? dept.name : 'Municipal Operations';
    }

    const user = await User.create({
      fullName: normalizedFullName,
      email: normalizedEmail,
      phone: phone ? String(phone).trim() : '',
      password: normalizedPassword,
      role: requestedRole,
      department,
      departmentName,
    });

    const token = signToken(user._id);

    res.status(201).json({
      success: true,
      message: `Account created successfully as ${requestedRole === 'officer' ? 'Officer' : 'Citizen'}.`,
      token,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const normalizedPassword = String(password || '').trim();
    if (!normalizedEmail || !normalizedPassword) {
      throw new AppError('Email and password are required.', 400);
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !user.isActive) {
      throw new AppError('Invalid email or password.', 401);
    }

    // Enforce single fixed-credential Admin account
    const fixedAdminEmail = (process.env.ADMIN_EMAIL || 'admin@civicportal.gov.in').trim().toLowerCase();
    if (user.role === 'admin' && normalizedEmail !== fixedAdminEmail) {
      throw new AppError('Invalid email or password.', 401);
    }

    const isMatch = await user.comparePassword(normalizedPassword);
    if (!isMatch) {
      throw new AppError('Invalid email or password.', 401);
    }

    const token = signToken(user._id);

    res.json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    next(error);
  }
};

export const getProfile = async (req, res) => {
  res.json({
    success: true,
    user: req.user.toSafeJSON(),
  });
};

export const updateProfile = async (req, res, next) => {
  try {
    const { fullName, phone } = req.body;
    const updates = {};
    if (fullName !== undefined) {
      const trimmed = String(fullName).trim();
      if (trimmed.length < 2) throw new AppError('Full name must be at least 2 characters.', 400);
      updates.fullName = trimmed;
    }
    if (phone !== undefined) {
      const trimmed = String(phone).trim();
      if (!trimmed) throw new AppError('Phone number cannot be empty.', 400);
      updates.phone = trimmed;
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select('-password');

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: updated.toSafeJSON(),
    });
  } catch (error) {
    next(error);
  }
};

export const getDemoAccounts = async (_req, res) => {
  if (!isDemoAuthEnabled()) {
    return res.json({
      success: true,
      enabled: false,
      accounts: [],
    });
  }

  res.json({
    success: true,
    enabled: true,
    accounts: DEMO_ACCOUNTS.map(({ role, label, fullName, email, password, description }) => ({
      role,
      label,
      fullName,
      email,
      password,
      description,
    })),
  });
};

export const demoLogin = async (req, res, next) => {
  try {
    if (!isDemoAuthEnabled()) {
      throw new AppError('Demo login is disabled in this environment.', 403);
    }

    const { role, email } = req.body;
    const demoConfig = email
      ? DEMO_ACCOUNTS.find((a) => a.email === String(email).trim().toLowerCase())
      : DEMO_ACCOUNTS.find((a) => a.role === role);
    if (!demoConfig) {
      throw new AppError('Invalid demo role requested. Choose citizen, officer, or admin.', 400);
    }

    let user = await User.findOne({ email: demoConfig.email });
    if (!user) {
      let departmentRef = null;
      if (demoConfig.departmentName) {
        const dept = await Department.findOne({ name: demoConfig.departmentName });
        departmentRef = dept ? dept._id : null;
      }
      user = await User.create({
        fullName: demoConfig.fullName,
        email: demoConfig.email,
        phone: demoConfig.phone,
        password: demoConfig.password,
        role: demoConfig.role,
        department: departmentRef,
        departmentName: demoConfig.departmentName || null,
        isDemo: true,
      });
    }

    const token = signToken(user._id);

    res.json({
      success: true,
      message: `Signed in as ${demoConfig.label}.`,
      token,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    next(error);
  }
};
