export type UserRole = 'donor' | 'ngo' | 'volunteer' | 'admin';
export type LanguageCode = 'en' | 'kn' | 'hi';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export type FoodCategory =
  | 'cooked_meals'
  | 'bakery'
  | 'produce'
  | 'dairy'
  | 'packaged'
  | 'beverages'
  | 'mixed';

export type QuantityUnit = 'meals' | 'kg' | 'packs' | 'boxes' | 'liters' | 'trays';

export type WorkflowStatus =
  | 'available'
  | 'requested'
  | 'accepted'
  | 'rejected'
  | 'pickup_assigned'
  | 'picked_up'
  | 'delivered'
  | 'cancelled'
  | 'expired';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Organisation {
  id: string;
  organisationName: string;
  type: string;
  registrationNumber?: string;
  address: string;
  area?: string;
  city: string;
  location?: { type: 'Point'; coordinates: [number, number] };
  description?: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  verificationDocuments?: Array<{ label: string; referenceId?: string; uploadedAt: string }>;
  reviewedAt?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: 'active' | 'suspended';
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  preferredLanguage: LanguageCode;
  vehicleInfo?: string;
  availabilityNote?: string;
  serviceArea?: string;
  isDemo?: boolean;
  lastLoginAt?: string;
  createdAt: string;
  organisation: Organisation | null;
}

export interface StatusHistoryEntry {
  status: string;
  actorId: string;
  actorRole: string;
  note?: string;
  at: string;
}

export interface Donation {
  id: string;
  donorId: string;
  donorName: string;
  donorType: string;
  donorContact?: { name?: string; phone?: string; email?: string };
  title: string;
  description: string;
  category: FoodCategory;
  quantity: number;
  remainingQuantity: number;
  unit: QuantityUnit;
  preparedAt: string;
  bestBeforeAt: string;
  collectionDeadline: string;
  pickupAddress: string;
  area: string;
  city: string;
  location: GeoPoint | null;
  imageUrl: string | null;
  dietaryTags: string[];
  allergens: string[];
  instructions?: string;
  foodSafetyDeclared: boolean;
  status: WorkflowStatus;
  statusHistory: StatusHistoryEntry[];
  isFlagged: boolean;
  moderationNote?: string;
  isDemo: boolean;
  myRequest?: { id: string; status: WorkflowStatus; requestedQuantity: number } | null;
  createdAt: string;
  updatedAt: string;
}

export interface FoodRequestItem {
  id: string;
  donationId: string;
  requestedQuantity: number;
  message: string;
  status: WorkflowStatus;
  donorDecisionAt?: string;
  donorDecisionNote?: string;
  statusHistory: StatusHistoryEntry[];
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  donation: {
    id: string;
    title: string;
    category: FoodCategory;
    quantity: number;
    remainingQuantity: number;
    unit: QuantityUnit;
    collectionDeadline: string;
    bestBeforeAt: string;
    pickupAddress: string;
    area: string;
    city: string;
    location: GeoPoint | null;
    instructions?: string;
    imageUrl: string | null;
    dietaryTags: string[];
    allergens: string[];
    status: WorkflowStatus;
  } | null;
  donor: {
    id: string;
    name: string;
    contactName?: string;
    phone?: string;
    email?: string;
  };
  ngo: {
    id: string;
    name: string;
    contactName?: string;
    address?: string;
    phone?: string;
    email?: string;
  };
  pickup: {
    id: string;
    status: WorkflowStatus;
    pickupWindowStart?: string;
    pickupWindowEnd?: string;
    pickupNotes?: string;
    pickedUpAt?: string;
    deliveredAt?: string;
    volunteer: {
      id: string;
      name: string;
      phone?: string;
      vehicleInfo?: string;
      serviceArea?: string;
    } | null;
  } | null;
}

export interface PickupTask {
  id: string;
  requestId: string;
  donationId: string;
  status: WorkflowStatus;
  pickupWindowStart?: string;
  pickupWindowEnd?: string;
  pickupNotes: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  statusHistory: StatusHistoryEntry[];
  isDemo: boolean;
  createdAt: string;
  requestedQuantity: number;
  donation: {
    id: string;
    title: string;
    category: FoodCategory;
    unit: QuantityUnit;
    pickupAddress: string;
    area: string;
    city: string;
    location: GeoPoint | null;
    instructions: string;
    collectionDeadline: string;
    dietaryTags: string[];
    allergens: string[];
    imageUrl: string | null;
  } | null;
  donor: { id: string; name: string; contactName?: string; phone?: string };
  ngo: { id: string; name: string; contactName?: string; address: string; phone?: string; location: GeoPoint | null };
  volunteer: { id: string; name: string; phone?: string; vehicleInfo?: string; serviceArea?: string } | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  readAt: string | null;
  relatedEntityType?: string;
  relatedEntityId?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface PublicStats {
  activeDonations: number;
  totalDonations: number;
  completedHandovers: number;
  approvedNgos: number;
  approvedVolunteers: number;
  activeDonors: number;
  totalUnitsRedistributed: number;
  containsDemoData: boolean;
  integrations: {
    cloudinaryConfigured: boolean;
    geocodingConfigured: boolean;
    openStreetMapTileProvider: boolean;
  };
}

export interface ApprovedVolunteer {
  id: string;
  name: string;
  serviceArea: string;
  vehicleInfo: string;
  availabilityNote: string;
  isDemo: boolean;
}

export interface AvailablePickupRequest {
  requestId: string;
  donationId: string;
  status: WorkflowStatus;
  canClaim: boolean;
  requestedQuantity: number;
  message: string;
  isDemo: boolean;
  createdAt: string;
  donorDecisionAt?: string;
  donation: {
    id: string;
    title: string;
    category: FoodCategory;
    unit: QuantityUnit;
    area: string;
    city: string;
    collectionDeadline: string;
    dietaryTags: string[];
    allergens: string[];
  };
  donor: { name: string };
  ngo: { name: string; area: string };
}
