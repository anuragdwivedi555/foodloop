import { Request, Response } from 'express';
import { Donation } from '../models/Donation';
import { FoodRequest } from '../models/Request';
import { Pickup } from '../models/Pickup';
import { Organisation } from '../models/Organisation';
import { User } from '../models/User';
import { AppError, asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { isValidObjectId } from '../utils/crypto';
import { recordAudit } from '../services/audit.service';
import { notifyMany, notifyUser } from '../services/notification.service';
import { syncExpiredDonations, recalculateDonationStatus } from '../services/donation.service';

async function hydrateRequest(reqDoc: any, viewer: any) {
  const [donation, donorOrg, ngoOrg, ngoUser, donorUser, pickup] = await Promise.all([
    Donation.findById(reqDoc.donationId).lean(),
    Organisation.findOne({ userId: reqDoc.donorId }).lean(),
    Organisation.findOne({ userId: reqDoc.ngoId }).lean(),
    User.findById(reqDoc.ngoId).select('name phone email').lean(),
    User.findById(reqDoc.donorId).select('name phone email').lean(),
    Pickup.findOne({ requestId: reqDoc._id }).lean(),
  ]);

  let volunteer: any = null;
  if (pickup) {
    const v = await User.findById(pickup.volunteerId).select('name phone vehicleInfo serviceArea').lean();
    if (v) {
      volunteer = {
        id: String(v._id),
        name: v.name,
        phone: v.phone || undefined,
        vehicleInfo: v.vehicleInfo || 'Standard transport',
        serviceArea: v.serviceArea || undefined,
      };
    }
  }

  const isAcceptedOrBeyond = ['accepted', 'pickup_assigned', 'picked_up', 'delivered'].includes(reqDoc.status);
  const isParticipant =
    viewer.role === 'admin' ||
    String(viewer._id) === String(reqDoc.donorId) ||
    String(viewer._id) === String(reqDoc.ngoId) ||
    (pickup && String(viewer._id) === String(pickup.volunteerId));

  const showContact = Boolean(isParticipant && isAcceptedOrBeyond);

  return {
    id: String(reqDoc._id),
    donationId: String(reqDoc.donationId),
    requestedQuantity: reqDoc.requestedQuantity,
    message: reqDoc.message || '',
    status: reqDoc.status,
    donorDecisionAt: reqDoc.donorDecisionAt,
    donorDecisionNote: reqDoc.donorDecisionNote || '',
    statusHistory: reqDoc.statusHistory || [],
    isDemo: reqDoc.isDemo,
    createdAt: reqDoc.createdAt,
    updatedAt: reqDoc.updatedAt,
    donation: donation
      ? {
          id: String(donation._id),
          title: donation.title,
          category: donation.category,
          quantity: donation.quantity,
          remainingQuantity: donation.remainingQuantity,
          unit: donation.unit,
          collectionDeadline: donation.collectionDeadline,
          bestBeforeAt: donation.bestBeforeAt,
          pickupAddress: showContact
            ? donation.pickupAddress
            : `${donation.area ? donation.area + ', ' : ''}${donation.city || 'Bengaluru'}`,
          area: donation.area || donation.city || 'Bengaluru',
          city: donation.city || 'Bengaluru',
          location:
            donation.location?.coordinates?.length === 2
              ? { lng: donation.location.coordinates[0], lat: donation.location.coordinates[1] }
              : null,
          instructions: showContact ? donation.instructions || '' : undefined,
          imageUrl: donation.imageUrl || null,
          dietaryTags: donation.dietaryTags || [],
          allergens: donation.allergens || [],
          status: donation.status,
        }
      : null,
    donor: {
      id: String(reqDoc.donorId),
      name: donorOrg?.organisationName || donorUser?.name || 'Donor',
      contactName: donorUser?.name,
      phone: showContact ? (donorUser as any)?.phone : undefined,
      email: showContact ? (donorUser as any)?.email : undefined,
    },
    ngo: {
      id: String(reqDoc.ngoId),
      name: ngoOrg?.organisationName || ngoUser?.name || 'NGO',
      contactName: ngoUser?.name,
      address: showContact ? ngoOrg?.address : ngoOrg?.area || ngoOrg?.city,
      phone: showContact ? (ngoUser as any)?.phone : undefined,
      email: showContact ? (ngoUser as any)?.email : undefined,
    },
    pickup: pickup
      ? {
          id: String(pickup._id),
          status: pickup.status,
          pickupWindowStart: pickup.pickupWindowStart,
          pickupWindowEnd: pickup.pickupWindowEnd,
          pickupNotes: pickup.pickupNotes || '',
          pickedUpAt: pickup.pickedUpAt,
          deliveredAt: pickup.deliveredAt,
          volunteer,
        }
      : null,
  };
}

export const createRequest = asyncHandler(async (req: Request, res: Response) => {
  await syncExpiredDonations();
  const ngo = req.user!;
  const { id: donationId } = req.params;
  const { requestedQuantity, message } = req.body;

  if (!isValidObjectId(donationId)) {
    throw new AppError(400, 'Invalid donation ID.', 'INVALID_ID');
  }

  const donation = await Donation.findById(donationId);
  if (!donation) {
    throw new AppError(404, 'Donation listing not found.', 'NOT_FOUND');
  }

  if (donation.collectionDeadline <= new Date() || donation.status === 'expired') {
    throw new AppError(400, 'This donation listing has expired and cannot be requested.', 'DONATION_EXPIRED');
  }

  if (donation.isFlagged) {
    throw new AppError(400, 'This listing is currently under moderation review.', 'DONATION_MODERATED');
  }

  if (!['available', 'requested', 'accepted'].includes(donation.status) || donation.remainingQuantity <= 0) {
    throw new AppError(400, 'This donation is no longer available for requests.', 'DONATION_UNAVAILABLE');
  }

  if (requestedQuantity > donation.remainingQuantity) {
    throw new AppError(
      400,
      `Requested quantity (${requestedQuantity}) exceeds available remaining quantity (${donation.remainingQuantity} ${donation.unit}).`,
      'QUANTITY_EXCEEDED'
    );
  }

  const existingPending = await FoodRequest.findOne({
    donationId: donation._id,
    ngoId: ngo._id,
    status: 'requested',
  });
  if (existingPending) {
    throw new AppError(
      409,
      'You already have a pending request for this donation. Please wait for the donor decision or cancel your existing request.',
      'DUPLICATE_REQUEST'
    );
  }

  const ngoOrg = await Organisation.findOne({ userId: ngo._id }).lean();

  const requestDoc = await FoodRequest.create({
    donationId: donation._id,
    donorId: donation.donorId,
    ngoId: ngo._id,
    requestedQuantity,
    message: message || '',
    status: 'requested',
    statusHistory: [
      {
        status: 'requested',
        actorId: ngo._id,
        actorRole: ngo.role,
        note: `Requested ${requestedQuantity} ${donation.unit}`,
        at: new Date(),
      },
    ],
    isDemo: Boolean(ngo.isDemo || donation.isDemo),
  });

  if (donation.status === 'available') {
    donation.status = 'requested';
    donation.statusHistory.push({
      status: 'requested',
      actorId: ngo._id,
      actorRole: ngo.role,
      note: `Request received from ${ngoOrg?.organisationName || ngo.name}`,
      at: new Date(),
    });
    await donation.save();
  }

  await notifyUser({
    userId: donation.donorId,
    type: 'new_request',
    title: 'New food request received',
    message: `${ngoOrg?.organisationName || ngo.name} requested ${requestedQuantity} ${donation.unit} of "${donation.title}".`,
    relatedEntityType: 'request',
    relatedEntityId: requestDoc._id,
  });

  // Also alert approved volunteers so they know a new NGO request is pending donor approval
  const approvedVolunteersForNewReq = await User.find({
    role: 'volunteer',
    status: 'active',
    verificationStatus: 'approved',
  })
    .select('_id')
    .lean();

  if (approvedVolunteersForNewReq.length > 0) {
    await notifyMany(
      approvedVolunteersForNewReq.map((v) => ({
        userId: v._id,
        type: 'pickup_available' as const,
        title: 'New pending NGO request',
        message: `${ngoOrg?.organisationName || ngo.name} requested ${requestedQuantity} ${donation.unit} of "${donation.title}" (${donation.area || donation.city}). Once accepted by the donor, you can claim the pickup.`,
        relatedEntityType: 'request',
        relatedEntityId: requestDoc._id,
      }))
    );
  }

  await recordAudit({
    actorId: ngo._id,
    actorRole: ngo.role,
    actorName: ngo.name,
    action: 'REQUEST_CREATED',
    entityType: 'request',
    entityId: requestDoc._id,
    note: `Requested ${requestedQuantity} ${donation.unit} for "${donation.title}"`,
  });

  const hydrated = await hydrateRequest(requestDoc.toObject(), ngo);
  return sendSuccess(res, hydrated, 201, 'Food request submitted to the donor.');
});

export const getMyRequests = asyncHandler(async (req: Request, res: Response) => {
  await syncExpiredDonations();
  const user = req.user!;
  const { status } = req.query as Record<string, string>;

  const filter: Record<string, any> = {};
  if (user.role === 'ngo') {
    filter.ngoId = user._id;
  } else if (user.role === 'donor') {
    filter.donorId = user._id;
  } else if (user.role === 'volunteer') {
    const pickups = await Pickup.find({ volunteerId: user._id }).select('requestId').lean();
    filter._id = { $in: pickups.map((p) => p.requestId) };
  }
  // admin sees all

  if (status && status !== 'all') {
    filter.status = status;
  }

  const docs = await FoodRequest.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  const hydrated = await Promise.all(docs.map((d) => hydrateRequest(d, user)));

  return sendSuccess(res, hydrated);
});

export const decideRequest = asyncHandler(async (req: Request, res: Response) => {
  await syncExpiredDonations();
  const user = req.user!;
  const { id } = req.params;
  const { decision, note } = req.body;

  if (!isValidObjectId(id)) {
    throw new AppError(400, 'Invalid request ID.', 'INVALID_ID');
  }

  const requestDoc = await FoodRequest.findById(id);
  if (!requestDoc) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  if (String(requestDoc.donorId) !== String(user._id) && user.role !== 'admin') {
    throw new AppError(403, 'Only the owning donor can accept or reject this request.', 'FORBIDDEN');
  }

  if (requestDoc.status !== 'requested') {
    throw new AppError(
      400,
      `Cannot decide on a request with status "${requestDoc.status}".`,
      'INVALID_STATE'
    );
  }

  const donation = await Donation.findById(requestDoc.donationId);
  if (!donation) {
    throw new AppError(404, 'Parent donation not found.', 'NOT_FOUND');
  }

  if (decision === 'reject') {
    requestDoc.status = 'rejected';
    requestDoc.donorDecisionAt = new Date();
    requestDoc.donorDecisionNote = note || '';
    requestDoc.statusHistory.push({
      status: 'rejected',
      actorId: user._id,
      actorRole: user.role,
      note: note || 'Request rejected by donor',
      at: new Date(),
    });
    await requestDoc.save();

    await recalculateDonationStatus(String(donation._id));

    await notifyUser({
      userId: requestDoc.ngoId,
      type: 'request_rejected',
      title: 'Request declined',
      message: `Your request for "${donation.title}" was declined.${note ? ' Note: ' + note : ''}`,
      relatedEntityType: 'request',
      relatedEntityId: requestDoc._id,
    });

    await recordAudit({
      actorId: user._id,
      actorRole: user.role,
      actorName: user.name,
      action: 'REQUEST_REJECTED',
      entityType: 'request',
      entityId: requestDoc._id,
      note,
    });

    const hydrated = await hydrateRequest(requestDoc.toObject(), user);
    return sendSuccess(res, hydrated, 200, 'Request declined.');
  }

  // ACCEPT — Atomic quantity reservation prevents concurrent over-allocation!
  const reserved = await Donation.findOneAndUpdate(
    {
      _id: donation._id,
      status: { $in: ['available', 'requested', 'accepted'] },
      remainingQuantity: { $gte: requestDoc.requestedQuantity },
      collectionDeadline: { $gt: new Date() },
    },
    {
      $inc: { remainingQuantity: -requestDoc.requestedQuantity },
      $push: {
        statusHistory: {
          status: 'accepted',
          actorId: user._id,
          actorRole: user.role,
          note: `Reserved ${requestDoc.requestedQuantity} ${donation.unit} for accepted request`,
          at: new Date(),
        },
      },
    },
    { new: true }
  );

  if (!reserved) {
    throw new AppError(
      409,
      'Insufficient remaining quantity or donation has expired. Concurrent allocation prevented.',
      'OVER_ALLOCATION_PREVENTED'
    );
  }

  requestDoc.status = 'accepted';
  requestDoc.donorDecisionAt = new Date();
  requestDoc.donorDecisionNote = note || '';
  requestDoc.statusHistory.push({
    status: 'accepted',
    actorId: user._id,
    actorRole: user.role,
    note: note || 'Request accepted and quantity reserved',
    at: new Date(),
  });
  await requestDoc.save();

  await recalculateDonationStatus(String(donation._id));

  await notifyUser({
    userId: requestDoc.ngoId,
    type: 'request_accepted',
    title: 'Request accepted!',
    message: `Your request for ${requestDoc.requestedQuantity} ${donation.unit} of "${donation.title}" has been accepted. Exact pickup address is now unlocked.`,
    relatedEntityType: 'request',
    relatedEntityId: requestDoc._id,
  });

  // Alert approved volunteers that this accepted request is ready to claim for pickup
  const approvedVolunteersForPickup = await User.find({
    role: 'volunteer',
    status: 'active',
    verificationStatus: 'approved',
  })
    .select('_id')
    .lean();

  if (approvedVolunteersForPickup.length > 0) {
    await notifyMany(
      approvedVolunteersForPickup.map((v) => ({
        userId: v._id,
        type: 'pickup_available' as const,
        title: 'Pickup ready to accept!',
        message: `"${donation.title}" (${requestDoc.requestedQuantity} ${donation.unit}) in ${donation.area || donation.city} was accepted and needs a volunteer. Open your dashboard to accept it.`,
        relatedEntityType: 'request',
        relatedEntityId: requestDoc._id,
      }))
    );
  }

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    actorName: user.name,
    action: 'REQUEST_ACCEPTED',
    entityType: 'request',
    entityId: requestDoc._id,
    note: `Reserved ${requestDoc.requestedQuantity} ${donation.unit}; remaining: ${reserved.remainingQuantity}`,
  });

  const hydrated = await hydrateRequest(requestDoc.toObject(), user);
  return sendSuccess(res, hydrated, 200, 'Request accepted and quantity atomically reserved.');
});

export const cancelRequest = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new AppError(400, 'Invalid request ID.', 'INVALID_ID');
  }

  const requestDoc = await FoodRequest.findById(id);
  if (!requestDoc) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  if (String(requestDoc.ngoId) !== String(user._id) && user.role !== 'admin') {
    throw new AppError(403, 'You can only cancel your own requests.', 'FORBIDDEN');
  }

  if (!['requested', 'accepted'].includes(requestDoc.status)) {
    throw new AppError(
      400,
      `Cannot cancel a request with status "${requestDoc.status}".`,
      'INVALID_STATE'
    );
  }

  const wasAccepted = requestDoc.status === 'accepted';
  requestDoc.status = 'cancelled';
  requestDoc.statusHistory.push({
    status: 'cancelled',
    actorId: user._id,
    actorRole: user.role,
    note: 'Cancelled by NGO',
    at: new Date(),
  });
  await requestDoc.save();

  // If it was already accepted, return the reserved quantity back to the donation
  if (wasAccepted) {
    await Donation.findByIdAndUpdate(requestDoc.donationId, {
      $inc: { remainingQuantity: requestDoc.requestedQuantity },
    });
  }

  await recalculateDonationStatus(String(requestDoc.donationId));

  await notifyUser({
    userId: requestDoc.donorId,
    type: 'request_cancelled',
    title: 'NGO cancelled request',
    message: `An NGO cancelled their request (${requestDoc.requestedQuantity} units). Quantity has been updated.`,
    relatedEntityType: 'request',
    relatedEntityId: requestDoc._id,
  });

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    actorName: user.name,
    action: 'REQUEST_CANCELLED',
    entityType: 'request',
    entityId: requestDoc._id,
    note: wasAccepted ? 'Reserved quantity released back to donation' : 'Pending request cancelled',
  });

  const hydrated = await hydrateRequest(requestDoc.toObject(), user);
  return sendSuccess(res, hydrated, 200, 'Request cancelled.');
});
