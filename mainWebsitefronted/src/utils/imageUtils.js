import { API_BASE_URL } from '../services/api';

/**
 * Format photo URL to work correctly across both dev and production
 */
export const resolvePhotoUrl = (photo) => {
  if (!photo) return '/assets/web/faculty-team-full.png';
  if (photo.startsWith('data:') || photo.startsWith('http://') || photo.startsWith('https://')) {
    return photo;
  }
  if (photo.startsWith('/uploads/')) {
    const backendOrigin = API_BASE_URL.startsWith('http') ? API_BASE_URL.replace(/\/api\/?$/, '') : '';
    return `${backendOrigin}${photo}`;
  }
  return photo;
};
