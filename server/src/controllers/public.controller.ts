import { Request, Response } from 'express';
import { Donation } from '../models/Donation';
import { FoodRequest } from '../models/Request';
import { User } from '../models/User';
import { asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { syncExpiredDonations } from '../services/donation.service';
import { env } from '../config/env';

export const getPublicStats = asyncHandler(async (_req: Request, res: Response) => {
  await syncExpiredDonations();

  const [
    activeDonations,
    totalDonations,
    completedHandovers,
    approvedNgos,
    approvedVolunteers,
    activeDonors,
    deliveredAgg,
    demoDonationCount,
  ] = await Promise.all([
    Donation.countDocuments({
      status: { $in: ['available', 'requested', 'accepted'] },
      remainingQuantity: { $gt: 0 },
      collectionDeadline: { $gt: new Date() },
      isFlagged: { $ne: true },
    }),
    Donation.countDocuments({ status: { $ne: 'cancelled' } }),
    FoodRequest.countDocuments({ status: 'delivered' }),
    User.countDocuments({ role: 'ngo', verificationStatus: 'approved', status: 'active' }),
    User.countDocuments({ role: 'volunteer', verificationStatus: 'approved', status: 'active' }),
    User.countDocuments({ role: 'donor', status: 'active' }),
    FoodRequest.aggregate([
      { $match: { status: 'delivered' } },
      { $group: { _id: null, totalUnits: { $sum: '$requestedQuantity' } } },
    ]),
    Donation.countDocuments({ isDemo: true }),
  ]);

  return sendSuccess(res, {
    activeDonations,
    totalDonations,
    completedHandovers,
    approvedNgos,
    approvedVolunteers,
    activeDonors,
    totalUnitsRedistributed: Math.round(deliveredAgg[0]?.totalUnits || 0),
    containsDemoData: demoDonationCount > 0,
    integrations: {
      cloudinaryConfigured: env.cloudinary.isConfigured,
      geocodingConfigured: env.geocoding.isConfigured,
      openStreetMapTileProvider: true,
    },
  });
});

export const healthCheck = asyncHandler(async (_req: Request, res: Response) => {
  return sendSuccess(res, {
    status: 'ok',
    service: 'foodloop-api',
    timestamp: new Date().toISOString(),
  });
});
