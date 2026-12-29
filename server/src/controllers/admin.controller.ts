import { Request, Response } from 'express';
import { User } from '../models/User';
import { Organisation } from '../models/Organisation';
import { Donation } from '../models/Donation';
import { FoodRequest } from '../models/Request';
import { Pickup } from '../models/Pickup';
import { AuditLog } from '../models/AuditLog';
import { AppError, asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { isValidObjectId } from '../utils/crypto';
import { recordAudit } from '../services/audit.service';
import { notifyUser } from '../services/notification.service';
import { syncExpiredDonations } from '../services/donation.service';

export const getAdminMetrics = asyncHandler(async (_req: Request, res: Response) => {
  await syncExpiredDonations();

  const [
    totalUsers,
    totalDonors,
    totalNgos,
    totalVolunteers,
    pendingNgoVerifications,
    pendingVolunteerVerifications,
    activeDonations,
    expiredDonations,
    completedHandovers,
    totalDonations,
    pickupsInProgress,
    categoryAgg,
    statusAgg,
    demoCount,
    deliveredMealsAgg,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: 'donor' }),
    User.countDocuments({ role: 'ngo' }),
    User.countDocuments({ role: 'volunteer' }),
    User.countDocuments({ role: 'ngo', verificationStatus: 'pending' }),
    User.countDocuments({ role: 'volunteer', verificationStatus: 'pending' }),
    Donation.countDocuments({ status: { $in: ['available', 'requested', 'accepted', 'pickup_assigned', 'picked_up'] } }),
    Donation.countDocuments({ status: 'expired' }),
    FoodRequest.countDocuments({ status: 'delivered' }),
    Donation.countDocuments({}),
    Pickup.countDocuments({ status: { $in: ['pickup_assigned', 'picked_up'] } }),
    Donation.aggregate([{ $group: { _id: '$category', count: { $sum: 1 }, quantity: { $sum: '$quantity' } } }]),
    Donation.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Donation.countDocuments({ isDemo: true }),
    FoodRequest.aggregate([
      { $match: { status: 'delivered' } },
      { $group: { _id: null, totalQuantity: { $sum: '$requestedQuantity' } } },
    ]),
  ]);

  // Last 7 days donation & handover activity
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [recentDonations, recentHandovers] = await Promise.all([
    Donation.find({ createdAt: { $gte: sevenDaysAgo } }).select('createdAt').lean(),
    FoodRequest.find({ status: 'delivered', updatedAt: { $gte: sevenDaysAgo } }).select('updatedAt').lean(),
  ]);

  const dailyActivity: Array<{ date: string; donations: number; handovers: number }> = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const isoDay = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
    dailyActivity.push({
      date: label,
      donations: recentDonations.filter((x) => new Date(x.createdAt).toISOString().slice(0, 10) === isoDay).length,
      handovers: recentHandovers.filter((x) => new Date(x.updatedAt).toISOString().slice(0, 10) === isoDay).length,
    });
  }

  return sendSuccess(res, {
    summary: {
      totalUsers,
      totalDonors,
      totalNgos,
      totalVolunteers,
      pendingNgoVerifications,
      pendingVolunteerVerifications,
      activeDonations,
      expiredDonations,
      completedHandovers,
      totalDonations,
      pickupsInProgress,
      totalUnitsHandedOver: Math.round(deliveredMealsAgg[0]?.totalQuantity || 0),
      containsDemoData: demoCount > 0,
    },
    charts: {
      byCategory: categoryAgg.map((c) => ({ category: c._id, count: c.count, quantity: Math.round(c.quantity) })),
      byStatus: statusAgg.map((s) => ({ status: s._id, count: s.count })),
      dailyActivity,
    },
  });
});

export const getVerificationsQueue = asyncHandler(async (req: Request, res: Response) => {
  const { status = 'all' } = req.query as Record<string, string>;
  const filter: Record<string, any> = { role: { $in: ['donor', 'ngo', 'volunteer'] } };
  if (status !== 'all') {
    filter.verificationStatus = status;
  }

  const users = await User.find(filter)
    .select('+phone +identityNumber +verificationDocumentUrl +verificationDocumentLabel')
    .sort({ createdAt: -1 })
    .lean();
  const orgs = await Organisation.find({ userId: { $in: users.map((u) => u._id) } }).lean();
  const orgMap = new Map(orgs.map((o) => [String(o.userId), o]));

  const items = users.map((u) => {
    const org = orgMap.get(String(u._id));
    const orgDoc = org?.verificationDocuments?.[0];
    const referenceId =
      u.identityNumber || org?.registrationNumber || orgDoc?.referenceId || '';
    const documentUrl = u.verificationDocumentUrl || orgDoc?.url || null;
    const documentLabel =
      u.verificationDocumentLabel ||
      orgDoc?.label ||
      (u.role === 'donor'
        ? 'FSSAI Licence / Registration'
        : u.role === 'ngo'
          ? 'NGO Registration / 80G Certificate'
          : 'Government ID / Driving Licence');

    return {
      id: String(u._id),
      name: u.name,
      email: u.email,
      phone: u.phone || '',
      role: u.role,
      status: u.status,
      verificationStatus: u.verificationStatus,
      rejectionReason: u.rejectionReason || '',
      vehicleInfo: u.vehicleInfo,
      serviceArea: u.serviceArea,
      availabilityNote: u.availabilityNote,
      verificationDocument: referenceId || documentUrl
        ? {
            label: documentLabel,
            referenceId,
            url: documentUrl,
          }
        : null,
      isDemo: u.isDemo,
      createdAt: u.createdAt,
      organisation: org
        ? {
            id: String(org._id),
            organisationName: org.organisationName,
            type: org.type,
            registrationNumber: org.registrationNumber,
            address: org.address,
            area: org.area,
            city: org.city,
            description: org.description,
            verificationStatus: org.verificationStatus,
            verificationDocuments: org.verificationDocuments || [],
            reviewedAt: org.reviewedAt,
          }
        : null,
    };
  });

  return sendSuccess(res, items);
});

export const decideVerification = asyncHandler(async (req: Request, res: Response) => {
  const admin = req.user!;
  const { id } = req.params;
  const { decision, reason } = req.body;

  if (!isValidObjectId(id)) {
    throw new AppError(400, 'Invalid user ID.', 'INVALID_ID');
  }

  const target = await User.findById(id);
  if (!target || !['donor', 'ngo', 'volunteer'].includes(target.role)) {
    throw new AppError(404, 'Account not found.', 'NOT_FOUND');
  }

  const newStatus = decision === 'approve' ? 'approved' : 'rejected';
  target.verificationStatus = newStatus;
  target.rejectionReason = decision === 'reject' ? reason || 'Application did not meet verification requirements.' : undefined;
  await target.save();

  await Organisation.findOneAndUpdate(
    { userId: target._id },
    {
      $set: {
        verificationStatus: newStatus,
        rejectionReason: target.rejectionReason,
        reviewedBy: admin._id,
        reviewedAt: new Date(),
      },
    }
  );

  await notifyUser({
    userId: target._id,
    type: decision === 'approve' ? 'verification_approved' : 'verification_rejected',
    title: decision === 'approve' ? 'Account verified!' : 'Verification declined',
    message:
      decision === 'approve'
        ? `Your ${target.role.toUpperCase()} account has been verified by an administrator. You now have full platform access.`
        : `Your verification application was declined.${target.rejectionReason ? ' Reason: ' + target.rejectionReason : ''}`,
    relatedEntityType: 'user',
    relatedEntityId: target._id,
  });

  // Notify a newly approved volunteer about ANY open/pending requests created even before they registered
  if (decision === 'approve' && target.role === 'volunteer') {
    await syncExpiredDonations();
    const openReqs = await FoodRequest.find({
      status: { $in: ['accepted', 'requested'] },
    })
      .select('_id status')
      .lean();
    if (openReqs.length > 0) {
      const readyCount = openReqs.filter((r) => r.status === 'accepted').length;
      const pendingCount = openReqs.filter((r) => r.status === 'requested').length;
      await notifyUser({
        userId: target._id,
        type: 'pickup_available',
        title: `${openReqs.length} open request${openReqs.length > 1 ? 's' : ''} waiting`,
        message: `There ${readyCount === 1 ? 'is' : 'are'} ${readyCount} accepted pickup${readyCount === 1 ? '' : 's'} ready to accept now and ${pendingCount} pending NGO request${pendingCount === 1 ? '' : 's'} awaiting donor approval. Check Open Pickups in your dashboard.`,
        relatedEntityType: 'pickup',
      });
    }
  }

  await recordAudit({
    actorId: admin._id,
    actorRole: admin.role,
    actorName: admin.name,
    action: decision === 'approve' ? 'VERIFICATION_APPROVED' : 'VERIFICATION_REJECTED',
    entityType: 'user',
    entityId: target._id,
    note: `${decision.toUpperCase()} ${target.role} "${target.name}"${reason ? ` — ${reason}` : ''}`,
  });

  return sendSuccess(
    res,
    { id: String(target._id), verificationStatus: target.verificationStatus },
    200,
    `${target.name} has been ${newStatus}.`
  );
});

export const listAllUsers = asyncHandler(async (req: Request, res: Response) => {
  const { role, status } = req.query as Record<string, string>;
  const filter: Record<string, any> = {};
  if (role && role !== 'all') filter.role = role;
  if (status && status !== 'all') filter.status = status;

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200).lean();
  const orgs = await Organisation.find({ userId: { $in: users.map((u) => u._id) } }).lean();
  const orgMap = new Map(orgs.map((o) => [String(o.userId), o]));

  return sendSuccess(
    res,
    users.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      verificationStatus: u.verificationStatus,
      organisationName: orgMap.get(String(u._id))?.organisationName || null,
      isDemo: u.isDemo,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
    }))
  );
});

export const updateAccountStatus = asyncHandler(async (req: Request, res: Response) => {
  const admin = req.user!;
  const { id } = req.params;
  const { status, reason } = req.body;

  if (!isValidObjectId(id)) {
    throw new AppError(400, 'Invalid user ID.', 'INVALID_ID');
  }

  if (String(admin._id) === id) {
    throw new AppError(400, 'You cannot suspend your own administrator account.', 'INVALID_ACTION');
  }

  const target = await User.findById(id);
  if (!target) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }

  target.status = status;
  await target.save();

  await notifyUser({
    userId: target._id,
    type: 'account_status',
    title: status === 'suspended' ? 'Account suspended' : 'Account reinstated',
    message:
      status === 'suspended'
        ? `Your account has been suspended by an administrator.${reason ? ' Reason: ' + reason : ''}`
        : 'Your account has been reinstated and is active again.',
    relatedEntityType: 'user',
    relatedEntityId: target._id,
  });

  await recordAudit({
    actorId: admin._id,
    actorRole: admin.role,
    actorName: admin.name,
    action: status === 'suspended' ? 'USER_SUSPENDED' : 'USER_REINSTATED',
    entityType: 'user',
    entityId: target._id,
    note: reason || `Changed status to ${status}`,
  });

  return sendSuccess(res, { id: String(target._id), status: target.status }, 200, `User status updated to ${status}.`);
});

export const moderateDonation = asyncHandler(async (req: Request, res: Response) => {
  const admin = req.user!;
  const { id } = req.params;
  const { action, note } = req.body;

  if (!isValidObjectId(id)) {
    throw new AppError(400, 'Invalid donation ID.', 'INVALID_ID');
  }

  const donation = await Donation.findById(id);
  if (!donation) {
    throw new AppError(404, 'Donation not found.', 'NOT_FOUND');
  }

  if (action === 'flag') {
    donation.isFlagged = true;
    donation.moderationNote = note || 'Flagged by administrator for review.';
  } else if (action === 'unflag') {
    donation.isFlagged = false;
    donation.moderationNote = note || 'Cleared by administrator.';
  } else if (action === 'remove') {
    donation.isFlagged = true;
    donation.status = 'cancelled';
    donation.moderationNote = note || 'Removed by administrator.';
  }

  donation.statusHistory.push({
    status: donation.status,
    actorId: admin._id,
    actorRole: admin.role,
    note: `Moderation (${action}): ${note || 'No note'}`,
    at: new Date(),
  });
  await donation.save();

  await notifyUser({
    userId: donation.donorId,
    type: 'donation_moderated',
    title: 'Listing moderation update',
    message: `Your listing "${donation.title}" was updated (${action}).${note ? ' Note: ' + note : ''}`,
    relatedEntityType: 'donation',
    relatedEntityId: donation._id,
  });

  await recordAudit({
    actorId: admin._id,
    actorRole: admin.role,
    actorName: admin.name,
    action: `DONATION_MODERATION_${action.toUpperCase()}`,
    entityType: 'donation',
    entityId: donation._id,
    note,
  });

  return sendSuccess(
    res,
    { id: String(donation._id), status: donation.status, isFlagged: donation.isFlagged, moderationNote: donation.moderationNote },
    200,
    `Moderation action "${action}" applied.`
  );
});

export const getAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const { entityType, limit = '100' } = req.query as Record<string, string>;
  const filter: Record<string, any> = {};
  if (entityType && entityType !== 'all') {
    filter.entityType = entityType;
  }

  const logs = await AuditLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(200, Math.max(10, parseInt(limit, 10) || 100)))
    .lean();

  return sendSuccess(
    res,
    logs.map((l) => ({
      id: String(l._id),
      actorRole: l.actorRole || 'system',
      actorName: l.actorName || 'System',
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      note: l.note || '',
      metadata: l.metadata,
      isDemo: l.isDemo,
      createdAt: l.createdAt,
    }))
  );
});
