import crypto from 'crypto';
import { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { AppError, asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';

export const uploadImageSchema = z.object({
  dataUrl: z
    .string()
    .trim()
    .refine(
      (val) => /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(val),
      'Only valid base64 JPEG, PNG, WebP, or GIF images are allowed.'
    ),
});

/**
 * Signed server-side upload to Cloudinary using Node's built-in crypto (SHA-1 signature).
 * CLOUDINARY_API_SECRET stays strictly on the backend.
 * Falls back cleanly to the compressed data URL if credentials are missing.
 */
async function uploadDataUrlToCloudinary(dataUrl: string, folder: string) {
  if (dataUrl.length > 4_200_000) {
    throw new AppError(400, 'Image is too large. Please upload an image under 3 MB.', 'IMAGE_TOO_LARGE');
  }

  if (!env.cloudinary.isConfigured) {
    return {
      url: dataUrl,
      provider: 'local_fallback' as const,
      statusCode: 200,
      message: 'Cloudinary is not configured; using compressed local image fallback.',
    };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `folder=${folder}&timestamp=${timestamp}${env.cloudinary.apiSecret}`;
  const signature = crypto.createHash('sha1').update(toSign).digest('hex');

  const formBody = new URLSearchParams({
    file: dataUrl,
    api_key: env.cloudinary.apiKey,
    timestamp: String(timestamp),
    folder,
    signature,
  });

  const endpoint = `https://api.cloudinary.com/v1_1/${env.cloudinary.cloudName}/image/upload`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formBody.toString(),
  });

  const json = (await response.json().catch(() => ({}))) as any;

  if (!response.ok || !json?.secure_url) {
    const reason = json?.error?.message || `Cloudinary upload failed (${response.status})`;
    throw new AppError(502, `Image upload failed: ${reason}`, 'CLOUDINARY_UPLOAD_ERROR');
  }

  return {
    url: json.secure_url as string,
    publicId: json.public_id as string,
    width: json.width as number,
    height: json.height as number,
    format: json.format as string,
    provider: 'cloudinary' as const,
    statusCode: 201,
    message: 'Image uploaded to Cloudinary.',
  };
}

export const uploadFoodImage = asyncHandler(async (req: Request, res: Response) => {
  const { dataUrl } = req.body as { dataUrl: string };
  const result = await uploadDataUrlToCloudinary(dataUrl, 'foodloop/donations');
  const { statusCode, message, ...payload } = result;
  return sendSuccess(res, payload, statusCode, message);
});

/**
 * Public (rate-limited) certificate image upload used during registration
 * for Donor FSSAI certificates, NGO 80G/Registration certificates, and Volunteer IDs.
 */
export const uploadCertificateImage = asyncHandler(async (req: Request, res: Response) => {
  const { dataUrl } = req.body as { dataUrl: string };
  const result = await uploadDataUrlToCloudinary(dataUrl, 'foodloop/certificates');
  const { statusCode, message, ...payload } = result;
  return sendSuccess(res, payload, statusCode, message);
});
