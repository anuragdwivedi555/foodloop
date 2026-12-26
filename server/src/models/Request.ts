import mongoose, { Schema, Document, Types } from 'mongoose';
import { IStatusHistoryEntry } from './Donation';

export type RequestStatus =
  | 'requested'
  | 'accepted'
  | 'rejected'
  | 'pickup_assigned'
  | 'picked_up'
  | 'delivered'
  | 'cancelled'
  | 'expired';

export interface IFoodRequest extends Document {
  _id: Types.ObjectId;
  donationId: Types.ObjectId;
  donorId: Types.ObjectId;
  ngoId: Types.ObjectId;
  requestedQuantity: number;
  message?: string;
  status: RequestStatus;
  donorDecisionAt?: Date;
  donorDecisionNote?: string;
  statusHistory: IStatusHistoryEntry[];
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RequestHistorySchema = new Schema<IStatusHistoryEntry>(
  {
    status: { type: String, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, required: true },
    note: { type: String, trim: true, maxlength: 400 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const RequestSchema = new Schema<IFoodRequest>(
  {
    donationId: { type: Schema.Types.ObjectId, ref: 'Donation', required: true, index: true },
    donorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ngoId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestedQuantity: { type: Number, required: true, min: 0.1 },
    message: { type: String, trim: true, maxlength: 600 },
    status: {
      type: String,
      enum: [
        'requested',
        'accepted',
        'rejected',
        'pickup_assigned',
        'picked_up',
        'delivered',
        'cancelled',
        'expired',
      ],
      default: 'requested',
      index: true,
    },
    donorDecisionAt: { type: Date },
    donorDecisionNote: { type: String, trim: true, maxlength: 400 },
    statusHistory: { type: [RequestHistorySchema], default: [] },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'requests' }
);

RequestSchema.index({ donationId: 1, ngoId: 1 });
RequestSchema.index({ ngoId: 1, status: 1 });
RequestSchema.index({ donorId: 1, status: 1 });

export const FoodRequest = mongoose.model<IFoodRequest>('Request', RequestSchema);
