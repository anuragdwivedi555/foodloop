import { Request, Response } from 'express';
import { FoodRequest } from '../models/Request';
import { Donation } from '../models/Donation';
import { Pickup } from '../models/Pickup';
import { User } from '../models/User';
import { Organisation } from '../models/Organisation';
import { AppError, asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { isValidObjectId } from '../utils/crypto';
import { recordAudit } from '../services/audit.service';
import { notifyMany } from '../services/notification.service';
import { recalculateDonationStatus } from '../services/donation.service';

export const assignVolunteer = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user!;
  const { id: requestId } = req.params;
  const { volunteerId, pickupWindowStart, pickupWindowEnd, pickupNotes } = req.body;

  if (!isValidObjectId(requestId) || !isValidObjectId(volunteerId)) {
    throw new AppError(400, 'Invalid request or volunteer ID.', 'INVALID_ID');
  }

  const requestDoc = await FoodRequest.findById(requestId);
  if (!requestDoc) {
    throw new AppError(404, 'Request not found.', 'NOT_FOUND');
  }

  if (actor.role !== 'admin' && String(requestDoc.donorId) !== String(actor._id)) {
    throw new AppError(403, 'Only the donor or an administrator can assign a volunteer.', 'FORBIDDEN');
  }

  if (!['accepted', 'pickup_assigned'].includes(requestDoc.status)) {
    throw new AppError(
      400,
      'A volunteer can only be assigned to an accepted request.',
      'INVALID_STATE'
    );
  }

  const volunteer = await User.findById(volunteerId);
  if (!volunteer || volunteer.role !== 'volunteer') {
    throw new AppError(404, 'Volunteer account not found.', 'NOT_FOUND');
  }
  if (volunteer.status !== 'active' || volunteer.verificationStatus !== 'approved') {
    throw new AppError(
      400,
      'Only active, admin-approved volunteers can be assigned to pickups.',
      'VOLUNTEER_NOT_APPROVED'
    );
  }

  const donation = await Donation.findById(requestDoc.donationId);
  if (!donation) {
    throw new AppError(404, 'Donation not found.', 'NOT_FOUND');
  }

  const existingPickup = await Pickup.findOne({ requestId: requestDoc._id });
  let pickup;

  if (existingPickup) {
    existingPickup.volunteerId = volunteer._id;
    existingPickup.assignedBy = actor._id;
    existingPickup.pickupWindowStart = pickupWindowStart ? new Date(pickupWindowStart) : existingPickup.pickupWindowStart;
    existingPickup.pickupWindowEnd = pickupWindowEnd ? new Date(pickupWindowEnd) : existingPickup.pickupWindowEnd;
    existingPickup.pickupNotes = pickupNotes ?? existingPickup.pickupNotes;
    existingPickup.status = 'pickup_assigned';
    existingPickup.statusHistory.push({
      status: 'pickup_assigned',
      actorId: actor._id,
      actorRole: actor.role,
      note: `Assigned volunteer ${volunteer.name}`,
      at: new Date(),
    });
    await existingPickup.save();
    pickup = existingPickup;
  } else {
    pickup = await Pickup.create({
      requestId: requestDoc._id,
      donationId: donation._id,
      donorId: requestDoc.donorId,
      ngoId: requestDoc.ngoId,
      volunteerId: volunteer._id,
      assignedBy: actor._id,
      pickupWindowStart: pickupWindowStart ? new Date(pickupWindowStart) : new Date(),
      pickupWindowEnd: pickupWindowEnd ? new Date(pickupWindowEnd) : donation.collectionDeadline,
      status: 'pickup_assigned',
      pickupNotes: pickupNotes || '',
      statusHistory: [
        {
          status: 'pickup_assigned',
          actorId: actor._id,
          actorRole: actor.role,
          note: `Assigned volunteer ${volunteer.name}`,
          at: new Date(),
        },
      ],
      isDemo: Boolean(requestDoc.isDemo),
    });
  }

  requestDoc.status = 'pickup_assigned';
  requestDoc.statusHistory.push({
    status: 'pickup_assigned',
    actorId: actor._id,
    actorRole: actor.role,
    note: `Volunteer ${volunteer.name} assigned for pickup`,
    at: new Date(),
  });
  await requestDoc.save();

  await recalculateDonationStatus(String(donation._id));

  await notifyMany([
    {
      userId: volunteer._id,
      type: 'volunteer_assigned',
      title: 'New pickup assigned',
      message: `You have been assigned to collect "${donation.title}" (${requestDoc.requestedQuantity} ${donation.unit}).`,
      relatedEntityType: 'pickup',
      relatedEntityId: pickup._id,
    },
    {
      userId: requestDoc.ngoId,
      type: 'volunteer_assigned',
      title: 'Volunteer assigned to your request',
      message: `${volunteer.name} has been assigned to pick up "${donation.title}".`,
      relatedEntityType: 'request',
      relatedEntityId: requestDoc._id,
    },
  ]);

  await recordAudit({
    actorId: actor._id,
    actorRole: actor.role,
    actorName: actor.name,
    action: 'VOLUNTEER_ASSIGNED',
    entityType: 'pickup',
    entityId: pickup._id,
    note: `Assigned ${volunteer.name} to request ${requestDoc._id}`,
  });

  return sendSuccess(
    res,
    {
      id: String(pickup._id),
      requestId: String(pickup.requestId),
      volunteerId: String(volunteer._id),
      volunteerName: volunteer.name,
      status: pickup.status,
      pickupWindowStart: pickup.pickupWindowStart,
      pickupWindowEnd: pickup.pickupWindowEnd,
      pickupNotes: pickup.pickupNotes,
    },
    200,
    `${volunteer.name} has been assigned to this pickup.`
  );
});

export const getMyPickups = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const filter: Record<string, any> = {};

  if (user.role === 'volunteer') {
    filter.volunteerId = user._id;
  } else if (user.role === 'donor') {
    filter.donorId = user._id;
  } else if (user.role === 'ngo') {
    filter.ngoId = user._id;
  }
  // admin sees all

  const pickups = await Pickup.find(filter).sort({ createdAt: -1 }).limit(100).lean();

  const results = await Promise.all(
    pickups.map(async (p) => {
      const [donation, requestDoc, donorOrg, ngoOrg, donorUser, ngoUser, volunteer] = await Promise.all([
        Donation.findById(p.donationId).lean(),
        FoodRequest.findById(p.requestId).lean(),
        Organisation.findOne({ userId: p.donorId }).lean(),
        Organisation.findOne({ userId: p.ngoId }).lean(),
        User.findById(p.donorId).select('name phone').lean(),
        User.findById(p.ngoId).select('name phone').lean(),
        User.findById(p.volunteerId).select('name phone vehicleInfo serviceArea').lean(),
      ]);

      return {
        id: String(p._id),
        requestId: String(p.requestId),
        donationId: String(p.donationId),
        status: p.status,
        pickupWindowStart: p.pickupWindowStart,
        pickupWindowEnd: p.pickupWindowEnd,
        pickupNotes: p.pickupNotes || '',
        pickedUpAt: p.pickedUpAt,
        deliveredAt: p.deliveredAt,
        statusHistory: p.statusHistory || [],
        isDemo: p.isDemo,
        createdAt: p.createdAt,
        requestedQuantity: requestDoc?.requestedQuantity || 0,
        donation: donation
          ? {
              id: String(donation._id),
              title: donation.title,
              category: donation.category,
              unit: donation.unit,
              pickupAddress: donation.pickupAddress,
              area: donation.area || donation.city,
              city: donation.city,
              location:
                donation.location?.coordinates?.length === 2
                  ? { lng: donation.location.coordinates[0], lat: donation.location.coordinates[1] }
                  : null,
              instructions: donation.instructions || '',
              collectionDeadline: donation.collectionDeadline,
              dietaryTags: donation.dietaryTags || [],
              allergens: donation.allergens || [],
              imageUrl: donation.imageUrl || null,
            }
          : null,
        donor: {
          id: String(p.donorId),
          name: donorOrg?.organisationName || donorUser?.name || 'Donor',
          contactName: donorUser?.name,
          phone: (donorUser as any)?.phone || undefined,
        },
        ngo: {
          id: String(p.ngoId),
          name: ngoOrg?.organisationName || ngoUser?.name || 'NGO',
          contactName: ngoUser?.name,
          address: ngoOrg?.address || ngoOrg?.city || '',
          phone: (ngoUser as any)?.phone || undefined,
          location:
            ngoOrg?.location?.coordinates?.length === 2
              ? { lng: ngoOrg.location.coordinates[0], lat: ngoOrg.location.coordinates[1] }
              : null,
        },
        volunteer: volunteer
          ? {
              id: String(volunteer._id),
              name: volunteer.name,
              phone: (volunteer as any)?.phone || undefined,
              vehicleInfo: volunteer.vehicleInfo,
              serviceArea: volunteer.serviceArea,
            }
          : null,
      };
    })
  );

  return sendSuccess(res, results);
});

export const updatePickupStatus = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user!;
  const { id } = req.params;
  const { status, note } = req.body;

  if (!isValidObjectId(id)) {
    throw new AppError(400, 'Invalid pickup ID.', 'INVALID_ID');
  }

  const pickup = await Pickup.findById(id);
  if (!pickup) {
    throw new AppError(404, 'Pickup task not found.', 'NOT_FOUND');
  }

  // Only assigned volunteer, owning donor, or admin can update pickup status
  const isAssignedVolunteer = String(pickup.volunteerId) === String(actor._id);
  const isDonor = String(pickup.donorId) === String(actor._id);
  if (!isAssignedVolunteer && !isDonor && actor.role !== 'admin') {
    throw new AppError(403, 'You are not authorised to update this pickup task.', 'FORBIDDEN');
  }

  if (status === 'picked_up') {
    if (pickup.status !== 'pickup_assigned') {
      throw new AppError(
        400,
        `Cannot mark as picked up from current status "${pickup.status}".`,
        'INVALID_TRANSITION'
      );
    }

    pickup.status = 'picked_up';
    pickup.pickedUpAt = new Date();
    pickup.statusHistory.push({
      status: 'picked_up',
      actorId: actor._id,
      actorRole: actor.role,
      note: note || 'Food collected from donor',
      at: new Date(),
    });
    await pickup.save();

    await FoodRequest.findByIdAndUpdate(pickup.requestId, {
      $set: { status: 'picked_up' },
      $push: {
        statusHistory: {
          status: 'picked_up',
          actorId: actor._id,
          actorRole: actor.role,
          note: note || 'Food collected from donor',
          at: new Date(),
        },
      },
    });

    await recalculateDonationStatus(String(pickup.donationId));

    const donation = await Donation.findById(pickup.donationId).select('title').lean();
    await notifyMany([
      {
        userId: pickup.donorId,
        type: 'pickup_status',
        title: 'Food collected',
        message: `"${donation?.title || 'Donation'}" has been marked as picked up by ${actor.name}.`,
        relatedEntityType: 'pickup',
        relatedEntityId: pickup._id,
      },
      {
        userId: pickup.ngoId,
        type: 'pickup_status',
        title: 'Food is on the way',
        message: `${actor.name} collected "${donation?.title || 'Donation'}" and is heading to your organisation. Prepare the QR handover code upon arrival.`,
        relatedEntityType: 'pickup',
        relatedEntityId: pickup._id,
      },
    ]);

    await recordAudit({
      actorId: actor._id,
      actorRole: actor.role,
      actorName: actor.name,
      action: 'PICKUP_COLLECTED',
      entityType: 'pickup',
      entityId: pickup._id,
      note,
    });

    return sendSuccess(res, { id: String(pickup._id), status: pickup.status, pickedUpAt: pickup.pickedUpAt }, 200, 'Pickup marked as collected.');
  }

  if (status === 'cancelled') {
    if (pickup.status === 'delivered') {
      throw new AppError(400, 'Cannot cancel a completed delivery.', 'INVALID_TRANSITION');
    }

    pickup.status = 'cancelled';
    pickup.statusHistory.push({
      status: 'cancelled',
      actorId: actor._id,
      actorRole: actor.role,
      note: note || 'Pickup cancelled',
      at: new Date(),
    });
    await pickup.save();

    await FoodRequest.findByIdAndUpdate(pickup.requestId, {
      $set: { status: 'accepted' },
      $push: {
        statusHistory: {
          status: 'accepted',
          actorId: actor._id,
          actorRole: actor.role,
          note: note || 'Pickup cancelled — awaiting reassignment',
          at: new Date(),
        },
      },
    });

    await recalculateDonationStatus(String(pickup.donationId));

    await recordAudit({
      actorId: actor._id,
      actorRole: actor.role,
      actorName: actor.name,
      action: 'PICKUP_CANCELLED',
      entityType: 'pickup',
      entityId: pickup._id,
      note,
    });

    return sendSuccess(res, { id: String(pickup._id), status: pickup.status }, 200, 'Pickup cancelled.');
  }

  throw new AppError(400, 'Unsupported pickup status transition.', 'INVALID_TRANSITION');
});
