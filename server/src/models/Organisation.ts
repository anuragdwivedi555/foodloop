import mongoose, { Schema, Document, Types } from 'mongoose';

export type OrganisationType =
  | 'restaurant'
  | 'hotel'
  | 'canteen'
  | 'event_organiser'
  | 'ngo'
  | 'community_kitchen'
  | 'shelter'
  | 'other';

export interface IOrganisation extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  organisationName: string;
  type: OrganisationType;
  registrationNumber?: string;
  address: string;
  area?: string;
  city: string;
  location?: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
  description?: string;
  verificationNotes?: string;
  verificationDocuments: Array<{
    label: string;
    referenceId?: string;
    url?: string;
    uploadedAt: Date;
  }>;
  verificationStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const OrganisationSchema = new Schema<IOrganisation>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    organisationName: { type: String, required: true, trim: true, maxlength: 160 },
    type: {
      type: String,
      enum: [
        'restaurant',
        'hotel',
        'canteen',
        'event_organiser',
        'ngo',
        'community_kitchen',
        'shelter',
        'other',
      ],
      required: true,
    },
    registrationNumber: { type: String, trim: true, maxlength: 80 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    area: { type: String, trim: true, maxlength: 100 },
    city: { type: String, required: true, trim: true, maxlength: 100, default: 'Bengaluru' },
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number],
        validate: {
          validator: (coords: number[]) =>
            !coords ||
            coords.length === 0 ||
            (coords.length === 2 &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90),
          message: 'Invalid GeoJSON coordinates [lng, lat]',
        },
      },
    },
    description: { type: String, trim: true, maxlength: 600 },
    verificationNotes: { type: String, trim: true, maxlength: 500 },
    verificationDocuments: [
      {
        label: { type: String, required: true, trim: true, maxlength: 120 },
        referenceId: { type: String, trim: true, maxlength: 120 },
        url: { type: String, trim: true, maxlength: 4500000 },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String, trim: true, maxlength: 400 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'organisations' }
);

OrganisationSchema.index({ location: '2dsphere' }, { sparse: true });

export const Organisation = mongoose.model<IOrganisation>('Organisation', OrganisationSchema);
