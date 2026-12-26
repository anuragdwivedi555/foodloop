import { Request, Response } from 'express';
import { HandoverToken } from '../models/HandoverToken';
import { FoodRequest } from '../models/Request';
import { Pickup } from '../models/Pickup';
import { Donation } from '../models/Donation';
import { env } from '../config/env';
import { AppError, asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import {
  generateRandomToken,
  generateShortCode,
  isValidObjectId,
  normalizeShortCode,
  sha256Hex,
} from '../utils/crypto';
import { recordAudit } from '../services/audit.service';
import { notifyMany } from '../services/notification.service';
import { recalculateDonationStatus } from '../services/donation.service';

/**
 * Generates a unique, random, single-use, time-limited QR token + manual fallback code.
 * ZERO personal information is embedded inside the QR payload — only { v: 1, t: rawToken }.
 * Only SHA-256 hashes are persisted in MongoDB; previous unused tokens for the request are revoked.
 */
export const createHandoverToken = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user!;
  const { requestId } = req.params;

  if (!isValidObjectId(requestId)) {
    throw new AppError(400, 'Invalid request ID.', 'INVALID_ID');
  }

  const requestDoc = await FoodRequest.findById(requestId);
  if (!requestDoc) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  const pickup = await Pickup.findOne({ requestId: requestDoc._id });
  const isParticipant =
    actor.role === 'admin' ||
    String(actor._id) === String(requestDoc.donorId) ||
    String(actor._id) === String(requestDoc.ngoId) ||
    (pickup && String(actor._id) === String(pickup.volunteerId));

  if (!isParticipant) {
    throw new AppError(403, 'You are not authorised to generate a handover code for this request.', 'FORBIDDEN');
  }

  if (requestDoc.status === 'delivered') {
    throw new AppError(400, 'This handover has already been completed.', 'ALREADY_COMPLETED');
  }

  if (!['accepted', 'pickup_assigned', 'picked_up'].includes(requestDoc.status)) {
    throw new AppError(
      400,
      `Handover token can only be generated for accepted or active pickups (current: ${requestDoc.status}).`,
      'INVALID_STATE'
    );
  }

  // Revoke any previous unused tokens for this request
  await HandoverToken.updateMany(
    { requestId: requestDoc._id, usedAt: null, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  const rawToken = generateRandomToken();
  const manualCode = generateShortCode();
  const normalizedCode = normalizeShortCode(manualCode);
  const expiresAt = new Date(Date.now() + env.qrTokenTtlMinutes * 60 * 1000);

  const tokenDoc = await HandoverToken.create({
    requestId: requestDoc._id,
    pickupId: pickup?._id,
    donationId: requestDoc.donationId,
    tokenHash: sha256Hex(rawToken),
    shortCodeHash: sha256Hex(normalizedCode),
    codeHint: normalizedCode.slice(-4),
    expiresAt,
    createdBy: actor._id,
    isDemo: Boolean(requestDoc.isDemo),
  });

  await recordAudit({
    actorId: actor._id,
    actorRole: actor.role,
    actorName: actor.name,
    action: 'HANDOVER_TOKEN_GENERATED',
    entityType: 'handoverToken',
    entityId: tokenDoc._id,
    note: `Generated single-use handover token for request ${requestDoc._id} (expires in ${env.qrTokenTtlMinutes}m)`,
  });

  // Minimal QR payload — NO PII whatsoever
  const qrPayload = JSON.stringify({ v: 1, t: rawToken });

  return sendSuccess(
    res,
    {
      tokenId: String(tokenDoc._id),
      requestId: String(requestDoc._id),
      qrPayload,
      manualCode,
      codeHint: tokenDoc.codeHint,
      expiresAt,
      ttlMinutes: env.qrTokenTtlMinutes,
    },
    201,
    'Single-use QR handover code generated. Share only at physical handover.'
  );
});

export const verifyHandover = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user!;
  const { token, code, requestId } = req.body as {
    token?: string;
    code?: string;
    requestId?: string;
  };

  let method: 'qr' | 'manual_code' = 'manual_code';
  let lookupHash = '';

  if (token && token.trim().length > 0) {
    let rawToken = token.trim();
    // Accept either raw token string or JSON payload { v: 1, t: "..." }
    if (rawToken.startsWith('{')) {
      try {
        const parsed = JSON.parse(rawToken);
        if (parsed && typeof parsed.t === 'string') {
          rawToken = parsed.t;
        }
      } catch {
        throw new AppError(400, 'Invalid QR code payload format.', 'INVALID_QR');
      }
    }
    lookupHash = sha256Hex(rawToken);
    method = 'qr';
  } else if (code && code.trim().length > 0) {
    lookupHash = sha256Hex(normalizeShortCode(code));
    method = 'manual_code';
  } else {
    throw new AppError(400, 'Please provide a QR code or manual verification code.', 'MISSING_TOKEN');
  }

  const hashQuery = method === 'qr' ? { tokenHash: lookupHash } : { shortCodeHash: lookupHash };
  const candidate = await HandoverToken.findOne(hashQuery);

  if (!candidate) {
    throw new AppError(400, 'Invalid handover code. Please verify and try again.', 'INVALID_TOKEN');
  }

  if (requestId && isValidObjectId(requestId) && String(candidate.requestId) !== requestId) {
    throw new AppError(
      400,
      'This handover code does not belong to the selected pickup/request.',
      'TOKEN_REQUEST_MISMATCH'
    );
  }

  if (candidate.usedAt) {
    throw new AppError(
      409,
      'This handover code has already been used and cannot be reused.',
      'TOKEN_ALREADY_USED'
    );
  }

  if (candidate.revokedAt) {
    throw new AppError(
      400,
      'This handover code was revoked because a newer code was generated.',
      'TOKEN_REVOKED'
    );
  }

  if (candidate.expiresAt <= new Date()) {
    throw new AppError(
      400,
      'This handover code has expired. Please generate a fresh code.',
      'TOKEN_EXPIRED'
    );
  }

  const requestDoc = await FoodRequest.findById(candidate.requestId);
  if (!requestDoc) {
    throw new AppError(404, 'Associated request not found.', 'NOT_FOUND');
  }

  const pickup = await Pickup.findOne({ requestId: requestDoc._id });

  const isParticipant =
    actor.role === 'admin' ||
    String(actor._id) === String(requestDoc.donorId) ||
    String(actor._id) === String(requestDoc.ngoId) ||
    (pickup && String(actor._id) === String(pickup.volunteerId));

  if (!isParticipant) {
    throw new AppError(
      403,
      'You are not authorised to verify handover for this request.',
      'FORBIDDEN'
    );
  }

  // Atomic single-use token consumption
  const consumed = await HandoverToken.findOneAndUpdate(
    {
      _id: candidate._id,
      usedAt: null,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        usedAt: new Date(),
        verifiedBy: actor._id,
        verifiedMethod: method,
      },
    },
    { new: true }
  );

  if (!consumed) {
    throw new AppError(409, 'This handover token was just used or expired.', 'TOKEN_ALREADY_USED');
  }

  const handoverTime = consumed.usedAt || new Date();

  requestDoc.status = 'delivered';
  requestDoc.statusHistory.push({
    status: 'delivered',
    actorId: actor._id,
    actorRole: actor.role,
    note: `Handover confirmed via ${method === 'qr' ? 'QR scan' : 'manual code'} (verified by ${actor.name})`,
    at: handoverTime,
  });
  await requestDoc.save();

  if (pickup) {
    pickup.status = 'delivered';
    if (!pickup.pickedUpAt) pickup.pickedUpAt = handoverTime;
    pickup.deliveredAt = handoverTime;
    pickup.verifiedHandoverTokenId = consumed._id;
    pickup.statusHistory.push({
      status: 'delivered',
      actorId: actor._id,
      actorRole: actor.role,
      note: `Verified via ${method === 'qr' ? 'QR scan' : 'manual code'}`,
      at: handoverTime,
    });
    await pickup.save();
  }

  await recalculateDonationStatus(String(requestDoc.donationId));

  const donation = await Donation.findById(requestDoc.donationId).select('title unit').lean();

  const notifications = [
    {
      userId: requestDoc.donorId,
      type: 'handover_completed' as const,
      title: 'Handover completed!',
      message: `${requestDoc.requestedQuantity} ${donation?.unit || 'units'} of "${donation?.title || 'Donation'}" delivered and verified.`,
      relatedEntityType: 'request',
      relatedEntityId: requestDoc._id,
    },
    {
      userId: requestDoc.ngoId,
      type: 'handover_completed' as const,
      title: 'Receipt confirmed!',
      message: `Handover for "${donation?.title || 'Donation'}" verified via ${method === 'qr' ? 'QR scan' : 'manual code'}.`,
      relatedEntityType: 'request',
      relatedEntityId: requestDoc._id,
    },
  ];
  if (pickup) {
    notifications.push({
      userId: pickup.volunteerId,
      type: 'handover_completed',
      title: 'Delivery verified!',
      message: `Thank you! Delivery of "${donation?.title || 'Donation'}" is complete and recorded.`,
      relatedEntityType: 'pickup',
      relatedEntityId: pickup._id,
    });
  }
  await notifyMany(notifications);

  await recordAudit({
    actorId: actor._id,
    actorRole: actor.role,
    actorName: actor.name,
    action: 'HANDOVER_VERIFIED',
    entityType: 'request',
    entityId: requestDoc._id,
    note: `Completed via ${method} (code hint ••••${consumed.codeHint})`,
    metadata: {
      method,
      verifiedAt: handoverTime.toISOString(),
      donorId: String(requestDoc.donorId),
      ngoId: String(requestDoc.ngoId),
      volunteerId: pickup ? String(pickup.volunteerId) : null,
      quantity: requestDoc.requestedQuantity,
    },
  });

  return sendSuccess(
    res,
    {
      requestId: String(requestDoc._id),
      donationTitle: donation?.title || 'Donation',
      quantity: requestDoc.requestedQuantity,
      unit: donation?.unit || 'units',
      verifiedAt: handoverTime,
      verifiedBy: actor.name,
      verifiedMethod: method,
      status: 'delivered',
    },
    200,
    'Handover verified and completed successfully!'
  );
});

export const getHandoverStatus = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user!;
  const { requestId } = req.params;
  if (!isValidObjectId(requestId)) {
    throw new AppError(400, 'Invalid request ID.', 'INVALID_ID');
  }

  const requestDoc = await FoodRequest.findById(requestId).lean();
  if (!requestDoc) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  const pickup = await Pickup.findOne({ requestId: requestDoc._id }).lean();
  const isParticipant =
    actor.role === 'admin' ||
    String(actor._id) === String(requestDoc.donorId) ||
    String(actor._id) === String(requestDoc.ngoId) ||
    (pickup && String(actor._id) === String(pickup.volunteerId));

  if (!isParticipant) {
    throw new AppError(403, 'Not authorised to view handover status.', 'FORBIDDEN');
  }

  const latestToken = await HandoverToken.findOne({ requestId: requestDoc._id })
    .sort({ createdAt: -1 })
    .select('codeHint expiresAt usedAt revokedAt verifiedMethod createdAt')
    .lean();

  return sendSuccess(res, {
    requestId: String(requestDoc._id),
    requestStatus: requestDoc.status,
    latestToken: latestToken
      ? {
          codeHint: latestToken.codeHint,
          expiresAt: latestToken.expiresAt,
          usedAt: latestToken.usedAt,
          revokedAt: latestToken.revokedAt,
          verifiedMethod: latestToken.verifiedMethod,
          createdAt: latestToken.createdAt,
        }
      : null,
  });
});
