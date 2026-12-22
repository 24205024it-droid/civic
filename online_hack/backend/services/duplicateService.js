import Complaint from '../models/Complaint.js';
import { calculateDistanceMeters } from '../utils/geo.js';

const SIMILAR_CATEGORIES = {
  Pothole: ['Pothole', 'Damaged road'],
  'Damaged road': ['Damaged road', 'Pothole'],
  'Drainage blockage': ['Drainage blockage', 'Water leakage'],
  'Water leakage': ['Water leakage', 'Drainage blockage'],
  'Garbage accumulation': ['Garbage accumulation'],
  'Broken streetlight': ['Broken streetlight'],
  'Damaged public infrastructure': ['Damaged public infrastructure', 'Damaged road'],
  Other: ['Other'],
};

export const getDuplicateRadiusMeters = () => {
  const configured = Number(process.env.DUPLICATE_RADIUS_METERS);
  return Number.isFinite(configured) && configured > 0 ? configured : 50;
};

/**
 * Checks existing non-resolved complaints (and recent resolved ones within radius)
 * for potential duplicates using category similarity, Haversine distance, and optional image hash.
 */
export const findPotentialDuplicates = async ({
  category,
  latitude,
  longitude,
  imageSha256 = null,
  excludeComplaintId = null,
  radiusMeters = getDuplicateRadiusMeters(),
}) => {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return [];
  }

  const candidateCategories = SIMILAR_CATEGORIES[category] || [category];
  // Rough bounding box (~1 deg lat = 111km) to minimize scanned documents before exact Haversine
  const latDelta = (radiusMeters * 1.5) / 111000;
  const lngDelta = (radiusMeters * 1.5) / (111000 * Math.max(Math.cos((lat * Math.PI) / 180), 0.1));

  const query = {
    category: { $in: candidateCategories },
    'location.latitude': { $gte: lat - latDelta, $lte: lat + latDelta },
    'location.longitude': { $gte: lng - lngDelta, $lte: lng + lngDelta },
  };

  if (excludeComplaintId) {
    query._id = { $ne: excludeComplaintId };
  }

  const candidates = await Complaint.find(query)
    .select('complaintId category status severity description location address supportCount image.url image.sha256 createdAt')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const matches = [];
  for (const item of candidates) {
    const dist = calculateDistanceMeters(
      lat,
      lng,
      item.location.latitude,
      item.location.longitude
    );

    const exactImageMatch =
      Boolean(imageSha256 && item.image?.sha256 && imageSha256 === item.image.sha256);

    if (dist <= radiusMeters || exactImageMatch) {
      const exactCategoryMatch = item.category === category;
      let matchReason = exactCategoryMatch
        ? `Same category within ${Math.round(dist)}m`
        : `Similar category (${item.category}) within ${Math.round(dist)}m`;
      if (exactImageMatch) {
        matchReason += ' • Identical photograph detected';
      }

      matches.push({
        _id: item._id,
        complaintId: item.complaintId,
        category: item.category,
        status: item.status,
        severity: item.severity,
        description: item.description,
        address: item.address,
        distanceMeters: Math.round(dist * 10) / 10,
        exactCategoryMatch,
        exactImageMatch,
        matchReason,
        supportCount: item.supportCount || 0,
        imageUrl: item.image?.url || null,
        createdAt: item.createdAt,
      });
    }
  }

  // Sort by identical image first, exact category next, then nearest distance
  matches.sort((a, b) => {
    if (a.exactImageMatch !== b.exactImageMatch) return a.exactImageMatch ? -1 : 1;
    if (a.exactCategoryMatch !== b.exactCategoryMatch) return a.exactCategoryMatch ? -1 : 1;
    return a.distanceMeters - b.distanceMeters;
  });

  return matches.slice(0, 5);
};
