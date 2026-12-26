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
 * Falls back cleanly if credentials are missing.
 */
export const uploadFoodImage = asyncHandler(async (req: Request, res: Response) => {
  const { dataUrl } = req.body as { dataUrl: string };

  // Rough size guard (~3 MB binary max)
  if (dataUrl.length > 4_200_000) {
    throw new AppError(400, 'Image is too large. Please upload an image under 3 MB.', 'IMAGE_TOO_LARGE');
  }

  if (!env.cloudinary.isConfigured) {
    return sendSuccess(
      res,
      {
        url: dataUrl,
        provider: 'local_fallback',
      },
      200,
      'Cloudinary is not configured; using compressed local image fallback.'
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'foodloop/donations';

  // Cloudinary signature: alphabetical param pairs + api_secret, SHA-1 hex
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

  return sendSuccess(
    res,
    {
      url: json.secure_url as string,
      publicId: json.public_id as string,
      width: json.width as number,
      height: json.height as number,
      format: json.format as string,
      provider: 'cloudinary',
    },
    201,
    'Image uploaded to Cloudinary.'
  );
});
