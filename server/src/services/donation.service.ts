import { Donation } from '../models/Donation';
import { FoodRequest } from '../models/Request';

/**
 * Transitions overdue donations (and their pending unaccepted requests) to 'expired'.
 * Called lazily before discovery/actions so expired listings can never be requested.
 */
export async function syncExpiredDonations(): Promise<void> {
  const now = new Date();
  const overdue = await Donation.find(
    {
      status: { $in: ['available', 'requested'] },
      collectionDeadline: { $lte: now },
      remainingQuantity: { $gt: 0 },
    },
    { _id: 1, donorId: 1, status: 1 }
  ).lean();

  if (overdue.length === 0) return;

  const ids = overdue.map((d) => d._id);
  await Donation.updateMany(
    { _id: { $in: ids } },
    {
      $set: { status: 'expired' },
    }
  );

  await FoodRequest.updateMany(
    {
      donationId: { $in: ids },
      status: 'requested',
    },
    {
      $set: { status: 'expired' },
    }
  );
}

/**
 * Recomputes a donation's summary status based on remainingQuantity and child requests.
 */
export async function recalculateDonationStatus(donationId: string): Promise<void> {
  const donation = await Donation.findById(donationId);
  if (!donation || donation.status === 'cancelled') return;

  const requests = await FoodRequest.find({ donationId: donation._id }).lean();
  const activeAccepted = requests.filter((r) =>
    ['accepted', 'pickup_assigned', 'picked_up'].includes(r.status)
  );
  const delivered = requests.filter((r) => r.status === 'delivered');
  const pending = requests.filter((r) => r.status === 'requested');

  if (donation.remainingQuantity === 0 && activeAccepted.length === 0 && delivered.length > 0) {
    donation.status = 'delivered';
    await donation.save();
    return;
  }

  if (donation.collectionDeadline <= new Date() && donation.remainingQuantity > 0 && activeAccepted.length === 0) {
    donation.status = 'expired';
    await donation.save();
    return;
  }

  if (activeAccepted.some((r) => r.status === 'picked_up')) {
    donation.status = 'picked_up';
  } else if (activeAccepted.some((r) => r.status === 'pickup_assigned')) {
    donation.status = 'pickup_assigned';
  } else if (activeAccepted.some((r) => r.status === 'accepted')) {
    donation.status = 'accepted';
  } else if (pending.length > 0) {
    donation.status = 'requested';
  } else if (donation.remainingQuantity > 0) {
    donation.status = 'available';
  }

  await donation.save();
}
