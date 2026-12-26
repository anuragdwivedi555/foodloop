import mongoose, { Schema, Document, Types } from 'mongoose';
import { IStatusHistoryEntry } from './Donation';

export type PickupStatus = 'pickup_assigned' | 'picked_up' | 'delivered' | 'cancelled';

export interface IPickup extends Document {
  _id: Types.ObjectId;
  requestId: Types.ObjectId;
  donationId: Types.ObjectId;
  donorId: Types.ObjectId;
  ngoId: Types.ObjectId;
  volunteerId: Types.ObjectId;
  assignedBy: Types.ObjectId;
  pickupWindowStart?: Date;
  pickupWindowEnd?: Date;
  status: PickupStatus;
  pickupNotes?: string;
  pickedUpAt?: Date;
  deliveredAt?: Date;
  verifiedHandoverTokenId?: Types.ObjectId;
  statusHistory: IStatusHistoryEntry[];
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PickupHistorySchema = new Schema<IStatusHistoryEntry>(
  {
    status: { type: String, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, required: true },
    note: { type: String, trim: true, maxlength: 400 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const PickupSchema = new Schema<IPickup>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: 'Request',
      required: true,
      unique: true,
      index: true,
    },
    donationId: { type: Schema.Types.ObjectId, ref: 'Donation', required: true, index: true },
    donorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ngoId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    volunteerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    pickupWindowStart: { type: Date },
    pickupWindowEnd: { type: Date },
    status: {
      type: String,
      enum: ['pickup_assigned', 'picked_up', 'delivered', 'cancelled'],
      default: 'pickup_assigned',
      index: true,
    },
    pickupNotes: { type: String, trim: true, maxlength: 500 },
    pickedUpAt: { type: Date },
    deliveredAt: { type: Date },
    verifiedHandoverTokenId: { type: Schema.Types.ObjectId, ref: 'HandoverToken' },
    statusHistory: { type: [PickupHistorySchema], default: [] },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'pickups' }
);

PickupSchema.index({ volunteerId: 1, status: 1 });

export const Pickup = mongoose.model<IPickup>('Pickup', PickupSchema);
