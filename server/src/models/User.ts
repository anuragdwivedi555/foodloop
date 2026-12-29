import mongoose, { Schema, Document, Types } from 'mongoose';

export type UserRole = 'donor' | 'ngo' | 'volunteer' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';
export type LanguageCode = 'en' | 'kn' | 'hi';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  phone?: string;
  role: UserRole;
  status: AccountStatus;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  preferredLanguage: LanguageCode;
  vehicleInfo?: string;
  availabilityNote?: string;
  serviceArea?: string;
  identityNumber?: string;
  verificationDocumentUrl?: string;
  verificationDocumentLabel?: string;
  isDemo: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, trim: true, maxlength: 30, select: false },
    role: {
      type: String,
      enum: ['donor', 'ngo', 'volunteer', 'admin'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved',
      index: true,
    },
    rejectionReason: { type: String, trim: true, maxlength: 400 },
    preferredLanguage: {
      type: String,
      enum: ['en', 'kn', 'hi'],
      default: 'en',
    },
    vehicleInfo: { type: String, trim: true, maxlength: 120 },
    availabilityNote: { type: String, trim: true, maxlength: 200 },
    serviceArea: { type: String, trim: true, maxlength: 120 },
    identityNumber: { type: String, trim: true, maxlength: 80, select: false },
    verificationDocumentUrl: { type: String, trim: true, maxlength: 4500000, select: false },
    verificationDocumentLabel: { type: String, trim: true, maxlength: 120, select: false },
    isDemo: { type: Boolean, default: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, collection: 'users' }
);

UserSchema.index({ role: 1, verificationStatus: 1, status: 1 });

export const User = mongoose.model<IUser>('User', UserSchema);
