import mongoose, { Schema, Document, Types } from 'mongoose';

export type FoodCategory =
  | 'cooked_meals'
  | 'bakery'
  | 'produce'
  | 'dairy'
  | 'packaged'
  | 'beverages'
  | 'mixed';

export type QuantityUnit = 'meals' | 'kg' | 'packs' | 'boxes' | 'liters' | 'trays';

export type DonationStatus =
  | 'available'
  | 'requested'
  | 'accepted'
  | 'pickup_assigned'
  | 'picked_up'
  | 'delivered'
  | 'cancelled'
  | 'expired';

export interface IStatusHistoryEntry {
  status: string;
  actorId: Types.ObjectId;
  actorRole: string;
  note?: string;
  at: Date;
}

export interface IDonation extends Document {
  _id: Types.ObjectId;
  donorId: Types.ObjectId;
  title: string;
  description: string;
  category: FoodCategory;
  quantity: number;
  remainingQuantity: number;
  unit: QuantityUnit;
  preparedAt: Date;
  bestBeforeAt: Date;
  collectionDeadline: Date;
  pickupAddress: string;
  area?: string;
  city: string;
  location?: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
  imageUrl?: string;
  dietaryTags: string[];
  allergens: string[];
  instructions?: string;
  foodSafetyDeclared: boolean;
  status: DonationStatus;
  statusHistory: IStatusHistoryEntry[];
  isFlagged: boolean;
  moderationNote?: string;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const StatusHistorySchema = new Schema<IStatusHistoryEntry>(
  {
    status: { type: String, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, required: true },
    note: { type: String, trim: true, maxlength: 400 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const DonationSchema = new Schema<IDonation>(
  {
    donorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 1200 },
    category: {
      type: String,
      enum: ['cooked_meals', 'bakery', 'produce', 'dairy', 'packaged', 'beverages', 'mixed'],
      required: true,
      index: true,
    },
    quantity: { type: Number, required: true, min: 0.1 },
    remainingQuantity: { type: Number, required: true, min: 0 },
    unit: {
      type: String,
      enum: ['meals', 'kg', 'packs', 'boxes', 'liters', 'trays'],
      required: true,
    },
    preparedAt: { type: Date, required: true },
    bestBeforeAt: { type: Date, required: true },
    collectionDeadline: { type: Date, required: true, index: true },
    pickupAddress: { type: String, required: true, trim: true, maxlength: 300 },
    area: { type: String, trim: true, maxlength: 100 },
    city: { type: String, trim: true, maxlength: 100, default: 'Bengaluru' },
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
    imageUrl: { type: String, trim: true },
    dietaryTags: [{ type: String, trim: true }],
    allergens: [{ type: String, trim: true }],
    instructions: { type: String, trim: true, maxlength: 600 },
    foodSafetyDeclared: { type: Boolean, required: true, default: false },
    status: {
      type: String,
      enum: [
        'available',
        'requested',
        'accepted',
        'pickup_assigned',
        'picked_up',
        'delivered',
        'cancelled',
        'expired',
      ],
      default: 'available',
      index: true,
    },
    statusHistory: { type: [StatusHistorySchema], default: [] },
    isFlagged: { type: Boolean, default: false, index: true },
    moderationNote: { type: String, trim: true, maxlength: 500 },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'donations' }
);

DonationSchema.index({ status: 1, collectionDeadline: 1 });
DonationSchema.index({ title: 'text', description: 'text', area: 'text', city: 'text' });
DonationSchema.index({ location: '2dsphere' }, { sparse: true });

export const Donation = mongoose.model<IDonation>('Donation', DonationSchema);
