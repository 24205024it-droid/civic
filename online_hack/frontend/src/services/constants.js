export const COMPLAINT_CATEGORIES = [
  'Pothole',
  'Garbage accumulation',
  'Water leakage',
  'Broken streetlight',
  'Drainage blockage',
  'Damaged road',
  'Damaged public infrastructure',
  'Other',
];

export const SEVERITY_LEVELS = ['Low', 'Medium', 'High', 'Critical'];

export const COMPLAINT_STATUSES = ['Pending', 'In Progress', 'Resolved'];

export const CATEGORY_TO_DEPARTMENT = {
  Pothole: 'Road Maintenance',
  'Damaged road': 'Road Maintenance',
  'Garbage accumulation': 'Sanitation Department',
  'Water leakage': 'Water Supply Department',
  'Broken streetlight': 'Electrical Department',
  'Drainage blockage': 'Drainage Department',
  'Damaged public infrastructure': 'Public Works Department',
  Other: 'Public Works Department',
};

export const SEVERITY_COLORS = {
  Critical: '#DC2626',
  High: '#EA580C',
  Medium: '#D97706',
  Low: '#16A34A',
};

export const STATUS_BADGE_STYLES = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const SEVERITY_BADGE_STYLES = {
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Critical: 'bg-red-50 text-red-700 border-red-200',
};

export const formatDate = (isoString) => {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatDateTime = (isoString) => {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const getRoleHomePath = (role) => {
  if (role === 'admin') return '/admin';
  if (role === 'officer') return '/officer';
  return '/citizen';
};
