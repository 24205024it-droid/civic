import { CATEGORY_TO_DEPARTMENT, COMPLAINT_CATEGORIES } from '../config/constants.js';
import Department from '../models/Department.js';

export const getRecommendedDepartmentName = (category) => {
  if (!category || !COMPLAINT_CATEGORIES.includes(category)) {
    return 'Public Works Department';
  }
  return CATEGORY_TO_DEPARTMENT[category] || 'Public Works Department';
};

export const resolveDepartment = async (departmentNameOrCategory, { isCategory = false } = {}) => {
  const targetName = isCategory
    ? getRecommendedDepartmentName(departmentNameOrCategory)
    : departmentNameOrCategory;

  const dept = await Department.findOne({ name: targetName, isActive: true });
  return {
    name: dept ? dept.name : targetName || 'Public Works Department',
    ref: dept ? dept._id : null,
  };
};
