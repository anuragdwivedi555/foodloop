import mongoose, { Schema, Document, Types } from 'mongoose';

export type NotificationType =
  | 'new_request'
  | 'request_accepted'
  | 'request_rejected'
  | 'request_cancelled'
  | 'volunteer_assigned'
  | 'pickup_available'
  | 'pickup_status'
  | 'handover_completed'
  | 'verification_approved'
  | 'verification_rejected'
  | 'account_status'
  | 'donation_moderated';

export interface INotification extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  readAt?: Date | null;
  relatedEntityType?: string;
  relatedEntityId?: string;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    readAt: { type: Date, default: null, index: true },
    relatedEntityType: { type: String, trim: true, maxlength: 40 },
    relatedEntityId: { type: String, trim: true, maxlength: 80 },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'notifications' }
);

NotificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);
