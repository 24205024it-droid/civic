import Notification from '../models/Notification.js';
import User from '../models/User.js';

export const createNotification = async ({
  recipient,
  type = 'system',
  title,
  message,
  complaint = null,
  complaintCode = null,
}) => {
  if (!recipient) return null;
  try {
    return await Notification.create({
      recipient,
      type,
      title,
      message,
      complaint,
      complaintCode,
    });
  } catch (error) {
    console.error('[Notification Error]', error.message);
    return null;
  }
};

export const notifyAdmins = async ({ type, title, message, complaint, complaintCode }) => {
  try {
    const admins = await User.find({ role: 'admin', isActive: true }).select('_id').lean();
    if (!admins.length) return;
    await Notification.insertMany(
      admins.map((admin) => ({
        recipient: admin._id,
        type,
        title,
        message,
        complaint,
        complaintCode,
      }))
    );
  } catch (error) {
    console.error('[Admin Notification Error]', error.message);
  }
};
