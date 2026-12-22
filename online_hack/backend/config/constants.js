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

export const USER_ROLES = ['citizen', 'officer', 'admin'];

export const VERIFICATION_STATUSES = [
  'Likely Resolved',
  'Needs Review',
  'Not Resolved',
  'Inconclusive',
];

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

export const DEFAULT_DEPARTMENTS = [
  {
    name: 'Road Maintenance',
    code: 'ROAD',
    description: 'Handles potholes, damaged asphalt, road markings, and carriageway repairs.',
    contactEmail: 'roads@civiceye.local',
    categories: ['Pothole', 'Damaged road'],
  },
  {
    name: 'Sanitation Department',
    code: 'SANI',
    description: 'Manages garbage accumulation, solid waste collection, and public cleanliness.',
    contactEmail: 'sanitation@civiceye.local',
    categories: ['Garbage accumulation'],
  },
  {
    name: 'Water Supply Department',
    code: 'WATR',
    description: 'Repairs leaking pipes, burst mains, and drinking water infrastructure.',
    contactEmail: 'water@civiceye.local',
    categories: ['Water leakage'],
  },
  {
    name: 'Electrical Department',
    code: 'ELEC',
    description: 'Maintains streetlights, public lighting poles, and electrical fixtures.',
    contactEmail: 'electrical@civiceye.local',
    categories: ['Broken streetlight'],
  },
  {
    name: 'Drainage Department',
    code: 'DRAN',
    description: 'Clears blocked storm drains, culverts, and sewage line obstructions.',
    contactEmail: 'drainage@civiceye.local',
    categories: ['Drainage blockage'],
  },
  {
    name: 'Public Works Department',
    code: 'PWD',
    description: 'Oversees general public infrastructure, footpaths, parks, and miscellaneous issues.',
    contactEmail: 'pwd@civiceye.local',
    categories: ['Damaged public infrastructure', 'Other'],
  },
];

export const SEVERITY_PRIORITY_BASE = {
  Low: 25,
  Medium: 50,
  High: 75,
  Critical: 92,
};

export const DEMO_ACCOUNTS = [
  {
    role: 'citizen',
    label: 'Citizen Demo',
    fullName: 'Ananya Sharma',
    email: 'citizen@civiceye.demo',
    phone: '+91 9876543210',
    password: 'DemoUser@123',
    description: 'Report issues, extract geotags, track complaints, support duplicates.',
  },
  {
    role: 'officer',
    label: 'Officer Demo',
    fullName: 'Vikram Patel',
    email: 'officer.sanitation@civiceye.demo',
    phone: '+91 9876543215',
    password: 'DemoUser@123',
    departmentName: 'Sanitation Department',
    description: 'Inspect citizen issues, verify geotags, acknowledge & rectify complaints.',
  },
  {
    role: 'admin',
    label: 'Admin Demo',
    fullName: 'Priya Nair',
    email: 'admin@civiceye.demo',
    phone: '+91 9876543212',
    password: 'DemoUser@123',
    description: 'Monitor citywide stats, assign officers, route departments, review verifications.',
  },
];

export const isDemoAuthEnabled = () =>
  process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEMO_AUTH === 'true';
