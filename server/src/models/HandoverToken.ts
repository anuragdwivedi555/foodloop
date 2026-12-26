import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IHandoverToken extends Document {
  _id: Types.ObjectId;
  requestId: Types.ObjectId;
  pickupId?: Types.ObjectId;
  donationId: Types.ObjectId;
  tokenHash: string;
  shortCodeHash: string;
  codeHint: string; // last 4 chars for display reference only; never raw token
  expiresAt: Date;
  usedAt?: Date;
  revokedAt?: Date;
  createdBy: Types.ObjectId;
  verifiedBy?: Types.ObjectId;
  verifiedMethod?: 'qr' | 'manual_code';
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const HandoverTokenSchema = new Schema<IHandoverToken>(
  {
    requestId: { type: Schema.Types.ObjectId, ref: 'Request', required: true, index: true },
    pickupId: { type: Schema.Types.ObjectId, ref: 'Pickup' },
    donationId: { type: Schema.Types.ObjectId, ref: 'Donation', required: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    shortCodeHash: { type: String, required: true, unique: true, index: true },
    codeHint: { type: String, required: true, maxlength: 8 },
    expiresAt: { type: Date, required: true, index: true },
    usedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedMethod: { type: String, enum: ['qr', 'manual_code'] },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'handoverTokens' }
);

export const HandoverToken = mongoose.model<IHandoverToken>('HandoverToken', HandoverTokenSchema);
