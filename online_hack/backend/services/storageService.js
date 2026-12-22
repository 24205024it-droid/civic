import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js';
import { UPLOADS_DIR } from '../middleware/upload.js';

export const computeFileSha256 = (filePath) => {
  const buffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buffer).digest('hex');
};

export const persistUploadedImage = async (file, folder = 'civiceye/complaints') => {
  if (!file || !file.path) {
    throw new Error('No uploaded image file provided.');
  }

  const sha256 = computeFileSha256(file.path);

  if (isCloudinaryConfigured()) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder,
        resource_type: 'image',
        transformation: [{ width: 1600, height: 1600, crop: 'limit', quality: 'auto' }],
      });
      // Remove local temp copy after successful Cloudinary upload
      fs.unlink(file.path, () => {});
      return {
        url: result.secure_url,
        publicId: result.public_id,
        storageType: 'cloudinary',
        mimeType: file.mimetype,
        originalName: file.originalname,
        sha256,
        uploadedAt: new Date(),
      };
    } catch (error) {
      // Clean up temp file if Cloudinary fails
      fs.unlink(file.path, () => {});
      throw new Error(`Cloud image upload failed: ${error.message}`);
    }
  }

  return {
    url: `/uploads/${path.basename(file.path)}`,
    publicId: path.basename(file.path),
    storageType: 'local',
    mimeType: file.mimetype,
    originalName: file.originalname,
    sha256,
    uploadedAt: new Date(),
  };
};

/**
 * Loads an image (either local /uploads file or remote HTTPS URL) into base64 for Gemini Vision.
 */
export const loadImageAsBase64 = async (imageMeta) => {
  if (!imageMeta || !imageMeta.url) {
    throw new Error('Image metadata is missing.');
  }

  if (imageMeta.url.startsWith('http://') || imageMeta.url.startsWith('https://')) {
    const response = await fetch(imageMeta.url);
    if (!response.ok) {
      throw new Error(`Failed to retrieve image from storage (${response.status}).`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const contentType = response.headers.get('content-type') || imageMeta.mimeType || 'image/jpeg';
    return {
      mimeType: contentType.split(';')[0].trim(),
      base64: Buffer.from(arrayBuffer).toString('base64'),
    };
  }

  const filename = path.basename(imageMeta.url);
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    throw new Error('Stored image file could not be found on the server.');
  }

  const buffer = fs.readFileSync(fullPath);
  const ext = path.extname(filename).toLowerCase();
  const mimeType =
    imageMeta.mimeType || (ext === '.png' ? 'image/png' : 'image/jpeg');

  return {
    mimeType,
    base64: buffer.toString('base64'),
  };
};

export const safeUnlink = (filePath) => {
  if (!filePath) return;
  fs.unlink(filePath, () => {});
};
