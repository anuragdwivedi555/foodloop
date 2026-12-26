import { Request, Response } from 'express';
import { Donation } from '../models/Donation';
import { FoodRequest } from '../models/Request';
import { Organisation } from '../models/Organisation';
import { User } from '../models/User';
import { AppError, asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { isValidObjectId } from '../utils/crypto';
import { recordAudit } from '../services/audit.service';
import { syncExpiredDonations } from '../services/donation.service';
import { notifyUser } from '../services/notification.service';

async function serializeDonation(doc: any, viewer?: any, includeAuthorizedContact = false) {
  const donorOrg = await Organisation.findOne({ userId: doc.donorId }).lean();
  const donorUser = includeAuthorizedContact
    ? await User.findById(doc.donorId).select('name phone email').lean()
    : await User.findById(doc.donorId).select('name').lean();

  const isOwner = viewer && String(viewer._id) === String(doc.donorId);
  const isAdmin = viewer && viewer.role === 'admin';
  const showExact = Boolean(isOwner || isAdmin || includeAuthorizedContact);

  return {
    id: String(doc._id),
    donorId: String(doc.donorId),
    donorName: donorOrg?.organisationName || donorUser?.name || 'Food Donor',
    donorType: donorOrg?.type || 'donor',
    donorContact: showExact
      ? {
          name: donorUser?.name,
          phone: (donorUser as any)?.phone || undefined,
          email: (donorUser as any)?.email || undefined,
        }
      : undefined,
    title: doc.title,
    description: doc.description,
    category: doc.category,
    quantity: doc.quantity,
    remainingQuantity: doc.remainingQuantity,
    unit: doc.unit,
    preparedAt: doc.preparedAt,
    bestBeforeAt: doc.bestBeforeAt,
    collectionDeadline: doc.collectionDeadline,
    // Public discovery shows approximate area/city until request is accepted
    pickupAddress: showExact ? doc.pickupAddress : `${doc.area ? doc.area + ', ' : ''}${doc.city || 'Bengaluru'} (exact address shared after acceptance)`,
    area: doc.area || doc.city || 'Local area',
    city: doc.city || 'Bengaluru',
    location: doc.location?.coordinates?.length === 2
      ? {
          lng: doc.location.coordinates[0],
          lat: doc.location.coordinates[1],
        }
      : null,
    imageUrl: doc.imageUrl || null,
    dietaryTags: doc.dietaryTags || [],
    allergens: doc.allergens || [],
    instructions: showExact ? doc.instructions || '' : undefined,
    foodSafetyDeclared: doc.foodSafetyDeclared,
    status: doc.status,
    statusHistory: showExact ? doc.statusHistory || [] : [],
    isFlagged: doc.isFlagged,
    moderationNote: isAdmin || isOwner ? doc.moderationNote : undefined,
    isDemo: doc.isDemo,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const listDonations = asyncHandler(async (req: Request, res: Response) => {
  await syncExpiredDonations();

  const {
    search,
    category,
    minQty,
    deadlineHours,
    dietary,
    status,
    lat,
    lng,
    radiusKm,
    mine,
    page = '1',
    limit = '24',
  } = req.query as Record<string, string>;

  const filter: Record<string, any> = {};

  if (mine === 'true') {
    if (!req.user) {
      throw new AppError(401, 'Authentication required to view your donations.', 'UNAUTHORIZED');
    }
    filter.donorId = req.user._id;
    if (status && status !== 'all') filter.status = status;
  } else {
    // Public / NGO discovery: only active non-expired listings with remaining quantity unless admin specifies
    if (req.user?.role === 'admin' && status) {
      if (status !== 'all') filter.status = status;
    } else {
      filter.status = { $in: ['available', 'requested', 'accepted'] };
      filter.remainingQuantity = { $gt: 0 };
      filter.collectionDeadline = { $gt: new Date() };
      filter.isFlagged = { $ne: true };
    }
  }

  if (category && category !== 'all') {
    filter.category = category;
  }

  if (dietary && dietary !== 'all') {
    filter.dietaryTags = dietary;
  }

  if (minQty && !Number.isNaN(Number(minQty))) {
    filter.remainingQuantity = { ...(filter.remainingQuantity || {}), $gte: Number(minQty) };
  }

  if (deadlineHours && !Number.isNaN(Number(deadlineHours))) {
    const maxTime = new Date(Date.now() + Number(deadlineHours) * 60 * 60 * 1000);
    filter.collectionDeadline = {
      ...(filter.collectionDeadline || { $gt: new Date() }),
      $lte: maxTime,
    };
  }

  if (search && search.trim().length > 0) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { description: regex }, { area: regex }, { city: regex }];
  }

  // Optional geo filter using 2dsphere index
  if (lat && lng && radiusKm && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng)) && !Number.isNaN(Number(radiusKm))) {
    filter.location = {
      $geoWithin: {
        $centerSphere: [[Number(lng), Number(lat)], Number(radiusKm) / 6378.1],
      },
    };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 24));
  const skip = (pageNum - 1) * limitNum;

  const [docs, total] = await Promise.all([
    Donation.find(filter).sort({ collectionDeadline: 1, createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Donation.countDocuments(filter),
  ]);

  const items = await Promise.all(
    docs.map((d) => serializeDonation(d, req.user, mine === 'true' || req.user?.role === 'admin'))
  );

  // If NGO is logged in, annotate which donations they already requested
  if (req.user?.role === 'ngo') {
    const myReqs = await FoodRequest.find({
      ngoId: req.user._id,
      donationId: { $in: docs.map((d) => d._id) },
    })
      .select('donationId status requestedQuantity _id')
      .lean();

    const reqMap = new Map<string, any>();
    for (const r of myReqs) {
      if (!reqMap.has(String(r.donationId)) || ['accepted', 'pickup_assigned', 'picked_up', 'requested'].includes(r.status)) {
        reqMap.set(String(r.donationId), {
          id: String(r._id),
          status: r.status,
          requestedQuantity: r.requestedQuantity,
        });
      }
    }
    for (const item of items as any[]) {
      item.myRequest = reqMap.get(item.id) || null;
    }
  }

  return sendSuccess(res, items, 200, undefined, {
    page: pageNum,
    limit: limitNum,
    total,
    totalPages: Math.ceil(total / limitNum),
  });
});

export const getDonationById = asyncHandler(async (req: Request, res: Response) => {
  await syncExpiredDonations();
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new AppError(400, 'Invalid donation ID.', 'INVALID_ID');
  }

  const donation = await Donation.findById(id).lean();
  if (!donation) {
    throw new AppError(404, 'Donation listing not found.', 'NOT_FOUND');
  }

  let hasAuthorizedAccess = false;
  if (req.user) {
    if (req.user.role === 'admin' || String(req.user._id) === String(donation.donorId)) {
      hasAuthorizedAccess = true;
    } else if (req.user.role === 'ngo') {
      const acceptedReq = await FoodRequest.exists({
        donationId: donation._id,
        ngoId: req.user._id,
        status: { $in: ['accepted', 'pickup_assigned', 'picked_up', 'delivered'] },
      });
      hasAuthorizedAccess = Boolean(acceptedReq);
    } else if (req.user.role === 'volunteer') {
      const { Pickup } = await import('../models/Pickup');
      const assigned = await Pickup.exists({
        donationId: donation._id,
        volunteerId: req.user._id,
      });
      hasAuthorizedAccess = Boolean(assigned);
    }
  }

  const serialized = await serializeDonation(donation, req.user, hasAuthorizedAccess);
  return sendSuccess(res, serialized);
});

export const createDonation = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const body = req.body;

  const location =
    typeof body.latitude === 'number' && typeof body.longitude === 'number'
      ? { type: 'Point' as const, coordinates: [body.longitude, body.latitude] as [number, number] }
      : undefined;

  const donation = await Donation.create({
    donorId: user._id,
    title: body.title,
    description: body.description,
    category: body.category,
    quantity: body.quantity,
    remainingQuantity: body.quantity,
    unit: body.unit,
    preparedAt: new Date(body.preparedAt),
    bestBeforeAt: new Date(body.bestBeforeAt),
    collectionDeadline: new Date(body.collectionDeadline),
    pickupAddress: body.pickupAddress,
    area: body.area || body.city || 'Bengaluru',
    city: body.city || 'Bengaluru',
    location,
    imageUrl: body.imageUrl || undefined,
    dietaryTags: body.dietaryTags || [],
    allergens: body.allergens || [],
    instructions: body.instructions || undefined,
    foodSafetyDeclared: true,
    status: 'available',
    statusHistory: [
      {
        status: 'available',
        actorId: user._id,
        actorRole: user.role,
        note: 'Donation listing published',
        at: new Date(),
      },
    ],
    isDemo: Boolean(user.isDemo),
  });

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    actorName: user.name,
    action: 'DONATION_CREATED',
    entityType: 'donation',
    entityId: donation._id,
    note: `Created listing "${donation.title}" (${donation.quantity} ${donation.unit})`,
  });

  const serialized = await serializeDonation(donation.toObject(), user, true);
  return sendSuccess(res, serialized, 201, 'Food donation published successfully.');
});

export const updateDonation = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new AppError(400, 'Invalid donation ID.', 'INVALID_ID');
  }

  const donation = await Donation.findById(id);
  if (!donation) {
    throw new AppError(404, 'Donation listing not found.', 'NOT_FOUND');
  }

  if (String(donation.donorId) !== String(user._id) && user.role !== 'admin') {
    throw new AppError(403, 'You can only modify your own donation listings.', 'FORBIDDEN');
  }

  if (['delivered', 'cancelled'].includes(donation.status)) {
    throw new AppError(400, `Cannot edit a donation that is already ${donation.status}.`, 'INVALID_STATE');
  }

  const body = req.body;

  if (body.status === 'cancelled') {
    const activeAccepted = await FoodRequest.exists({
      donationId: donation._id,
      status: { $in: ['picked_up'] },
    });
    if (activeAccepted) {
      throw new AppError(400, 'Cannot cancel a donation that has already been picked up.', 'INVALID_STATE');
    }

    donation.status = 'cancelled';
    donation.statusHistory.push({
      status: 'cancelled',
      actorId: user._id,
      actorRole: user.role,
      note: 'Listing closed by donor',
      at: new Date(),
    });
    await donation.save();

    // Cancel pending requests and notify NGOs
    const pendingReqs = await FoodRequest.find({
      donationId: donation._id,
      status: { $in: ['requested', 'accepted'] },
    });
    for (const r of pendingReqs) {
      r.status = 'cancelled';
      r.statusHistory.push({
        status: 'cancelled',
        actorId: user._id,
        actorRole: user.role,
        note: 'Parent donation was cancelled',
        at: new Date(),
      });
      await r.save();
      await notifyUser({
        userId: r.ngoId,
        type: 'request_cancelled',
        title: 'Donation cancelled',
        message: `"${donation.title}" has been closed by the donor.`,
        relatedEntityType: 'donation',
        relatedEntityId: donation._id,
      });
    }

    await recordAudit({
      actorId: user._id,
      actorRole: user.role,
      actorName: user.name,
      action: 'DONATION_CANCELLED',
      entityType: 'donation',
      entityId: donation._id,
    });

    const serialized = await serializeDonation(donation.toObject(), user, true);
    return sendSuccess(res, serialized, 200, 'Donation listing closed.');
  }

  if (body.title !== undefined) donation.title = body.title;
  if (body.description !== undefined) donation.description = body.description;
  if (body.category !== undefined) donation.category = body.category;
  if (body.unit !== undefined) donation.unit = body.unit;
  if (body.pickupAddress !== undefined) donation.pickupAddress = body.pickupAddress;
  if (body.area !== undefined) donation.area = body.area;
  if (body.city !== undefined) donation.city = body.city;
  if (body.imageUrl !== undefined) donation.imageUrl = body.imageUrl || undefined;
  if (body.dietaryTags !== undefined) donation.dietaryTags = body.dietaryTags;
  if (body.allergens !== undefined) donation.allergens = body.allergens;
  if (body.instructions !== undefined) donation.instructions = body.instructions;

  if (body.quantity !== undefined) {
    const reserved = donation.quantity - donation.remainingQuantity;
    if (body.quantity < reserved) {
      throw new AppError(
        400,
        `Cannot reduce quantity below already reserved amount (${reserved} ${donation.unit}).`,
        'INVALID_QUANTITY'
      );
    }
    donation.quantity = body.quantity;
    donation.remainingQuantity = Number((body.quantity - reserved).toFixed(2));
  }

  if (body.preparedAt !== undefined) donation.preparedAt = new Date(body.preparedAt);
  if (body.bestBeforeAt !== undefined) donation.bestBeforeAt = new Date(body.bestBeforeAt);
  if (body.collectionDeadline !== undefined) {
    const dl = new Date(body.collectionDeadline);
    if (dl <= new Date()) {
      throw new AppError(400, 'Collection deadline must be in the future.', 'INVALID_DATE');
    }
    donation.collectionDeadline = dl;
    if (donation.status === 'expired' && donation.remainingQuantity > 0) {
      donation.status = 'available';
    }
  }

  if (body.latitude === null || body.longitude === null) {
    donation.location = undefined;
  } else if (typeof body.latitude === 'number' && typeof body.longitude === 'number') {
    donation.location = { type: 'Point', coordinates: [body.longitude, body.latitude] };
  }

  donation.statusHistory.push({
    status: donation.status,
    actorId: user._id,
    actorRole: user.role,
    note: 'Listing updated',
    at: new Date(),
  });

  await donation.save();

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    actorName: user.name,
    action: 'DONATION_UPDATED',
    entityType: 'donation',
    entityId: donation._id,
  });

  const serialized = await serializeDonation(donation.toObject(), user, true);
  return sendSuccess(res, serialized, 200, 'Donation listing updated.');
});

export const getDonorSummary = asyncHandler(async (req: Request, res: Response) => {
  await syncExpiredDonations();
  const donorId = req.user!._id;

  const [donations, pendingRequests, completedHandovers] = await Promise.all([
    Donation.find({ donorId }).select('status quantity remainingQuantity unit').lean(),
    FoodRequest.countDocuments({ donorId, status: 'requested' }),
    FoodRequest.countDocuments({ donorId, status: 'delivered' }),
  ]);

  const activeDonations = donations.filter((d) =>
    ['available', 'requested', 'accepted', 'pickup_assigned', 'picked_up'].includes(d.status)
  ).length;

  const totalUnitsDonated = donations
    .filter((d) => d.status !== 'cancelled')
    .reduce((sum, d) => sum + (d.quantity || 0), 0);

  return sendSuccess(res, {
    totalDonations: donations.length,
    activeDonations,
    pendingRequests,
    completedHandovers,
    expiredDonations: donations.filter((d) => d.status === 'expired').length,
    totalUnitsDonated: Math.round(totalUnitsDonated),
  });
});
