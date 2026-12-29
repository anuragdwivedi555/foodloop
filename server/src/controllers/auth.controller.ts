import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { Organisation } from '../models/Organisation';
import { AppError, asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { signAuthToken, setAuthCookie, clearAuthCookie } from '../middleware/auth';
import { recordAudit } from '../services/audit.service';

async function buildUserProfile(userId: string) {
  const user = await User.findById(userId).select('+phone').lean();
  if (!user) return null;
  const organisation = await Organisation.findOne({ userId: user._id }).lean();
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    status: user.status,
    verificationStatus: user.verificationStatus,
    rejectionReason: user.rejectionReason,
    preferredLanguage: user.preferredLanguage,
    vehicleInfo: user.vehicleInfo,
    availabilityNote: user.availabilityNote,
    serviceArea: user.serviceArea,
    isDemo: user.isDemo,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    organisation: organisation
      ? {
          id: String(organisation._id),
          organisationName: organisation.organisationName,
          type: organisation.type,
          registrationNumber: organisation.registrationNumber,
          address: organisation.address,
          area: organisation.area,
          city: organisation.city,
          location: organisation.location,
          description: organisation.description,
          verificationStatus: organisation.verificationStatus,
          rejectionReason: organisation.rejectionReason,
          reviewedAt: organisation.reviewedAt,
        }
      : null,
  };
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const {
    name,
    email,
    password,
    phone,
    role,
    preferredLanguage,
    organisationName,
    organisationType,
    registrationNumber,
    verificationDocumentUrl,
    address,
    area,
    city,
    latitude,
    longitude,
    description,
    vehicleInfo,
    availabilityNote,
    serviceArea,
  } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'An account with this email address already exists.', 'EMAIL_EXISTS');
  }

  // Only donors are auto-approved; NGOs and Volunteers require admin verification
  // (Donors still appear in the Admin Verifications queue so admins can inspect their FSSAI certificate.)
  const verificationStatus = role === 'donor' ? 'approved' : 'pending';
  const passwordHash = await bcrypt.hash(password, 10);

  const documentLabel =
    role === 'donor'
      ? 'FSSAI Licence / Registration Certificate'
      : role === 'ngo'
        ? 'NGO Registration / 80G / Darpan Certificate'
        : 'Government ID / Driving Licence';

  const normalizedRefId =
    role === 'donor'
      ? String(registrationNumber).replace(/\s+/g, '')
      : String(registrationNumber).trim();

  const user = await User.create({
    name,
    email,
    passwordHash,
    phone: phone || undefined,
    role,
    status: 'active',
    verificationStatus,
    preferredLanguage: preferredLanguage || 'en',
    vehicleInfo: role === 'volunteer' ? vehicleInfo || undefined : undefined,
    availabilityNote: role === 'volunteer' ? availabilityNote || undefined : undefined,
    serviceArea: role === 'volunteer' ? serviceArea || undefined : undefined,
    identityNumber: normalizedRefId,
    verificationDocumentUrl,
    verificationDocumentLabel: documentLabel,
    isDemo: false,
  });

  if (role === 'donor' || role === 'ngo') {
    const orgName =
      organisationName && organisationName.trim().length > 0
        ? organisationName.trim()
        : role === 'ngo'
          ? `${name} Foundation`
          : name;
    const defaultType = role === 'ngo' ? 'ngo' : 'restaurant';
    const location =
      typeof latitude === 'number' && typeof longitude === 'number'
        ? { type: 'Point' as const, coordinates: [longitude, latitude] as [number, number] }
        : undefined;

    await Organisation.create({
      userId: user._id,
      organisationName: orgName,
      type: organisationType || defaultType,
      registrationNumber: normalizedRefId,
      address: address && address.trim().length > 0 ? address.trim() : 'Address not provided yet',
      area: area || undefined,
      city: city || 'Bengaluru',
      location,
      description: description || undefined,
      verificationDocuments: [
        {
          label: documentLabel,
          referenceId: normalizedRefId,
          url: verificationDocumentUrl,
          uploadedAt: new Date(),
        },
      ],
      verificationStatus,
      isDemo: false,
    });
  }

  await recordAudit({
    actorId: user._id,
    actorRole: user.role,
    actorName: user.name,
    action: 'USER_REGISTERED',
    entityType: 'user',
    entityId: user._id,
    note: `Registered as ${role} (${verificationStatus})`,
  });

  const token = signAuthToken(String(user._id), user.role);
  setAuthCookie(res, token);

  const profile = await buildUserProfile(String(user._id));
  return sendSuccess(
    res,
    { user: profile },
    201,
    verificationStatus === 'pending'
      ? 'Account created. Your profile is pending administrator verification.'
      : 'Account created successfully.'
  );
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (user.status === 'suspended') {
    throw new AppError(403, 'Your account has been suspended. Please contact support.', 'ACCOUNT_SUSPENDED');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAuthToken(String(user._id), user.role);
  setAuthCookie(res, token);

  const profile = await buildUserProfile(String(user._id));
  return sendSuccess(res, { user: profile }, 200, 'Signed in successfully.');
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  clearAuthCookie(res);
  return sendSuccess(res, { loggedOut: true }, 200, 'Signed out successfully.');
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError(401, 'Not authenticated.', 'UNAUTHORIZED');
  }
  const profile = await buildUserProfile(String(req.user._id));
  return sendSuccess(res, { user: profile });
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  const {
    name,
    phone,
    preferredLanguage,
    vehicleInfo,
    availabilityNote,
    serviceArea,
    organisationName,
    address,
    area,
    city,
    description,
    registrationNumber,
  } = req.body;

  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (phone !== undefined) updates.phone = phone;
  if (preferredLanguage !== undefined) updates.preferredLanguage = preferredLanguage;
  if (user.role === 'volunteer') {
    if (vehicleInfo !== undefined) updates.vehicleInfo = vehicleInfo;
    if (availabilityNote !== undefined) updates.availabilityNote = availabilityNote;
    if (serviceArea !== undefined) updates.serviceArea = serviceArea;
  }

  await User.findByIdAndUpdate(user._id, { $set: updates });

  if (
    (user.role === 'donor' || user.role === 'ngo') &&
    (organisationName !== undefined ||
      address !== undefined ||
      area !== undefined ||
      city !== undefined ||
      description !== undefined ||
      registrationNumber !== undefined)
  ) {
    const orgUpdates: Record<string, unknown> = {};
    if (organisationName !== undefined) orgUpdates.organisationName = organisationName;
    if (address !== undefined) orgUpdates.address = address;
    if (area !== undefined) orgUpdates.area = area;
    if (city !== undefined) orgUpdates.city = city;
    if (description !== undefined) orgUpdates.description = description;
    if (registrationNumber !== undefined) orgUpdates.registrationNumber = registrationNumber;
    await Organisation.findOneAndUpdate({ userId: user._id }, { $set: orgUpdates });
  }

  const profile = await buildUserProfile(String(user._id));
  return sendSuccess(res, { user: profile }, 200, 'Profile updated.');
});

export const listApprovedVolunteers = asyncHandler(async (_req: Request, res: Response) => {
  const volunteers = await User.find({
    role: 'volunteer',
    status: 'active',
    verificationStatus: 'approved',
  })
    .select('name serviceArea vehicleInfo availabilityNote isDemo')
    .sort({ name: 1 })
    .lean();

  return sendSuccess(
    res,
    volunteers.map((v) => ({
      id: String(v._id),
      name: v.name,
      serviceArea: v.serviceArea || 'Local area',
      vehicleInfo: v.vehicleInfo || 'Standard transport',
      availabilityNote: v.availabilityNote || 'Available on request',
      isDemo: v.isDemo,
    }))
  );
});
