import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Enter a valid email address').toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(100, 'Password is too long'),
    phone: z
      .string()
      .trim()
      .regex(/^\d{10}$/, 'Phone number must be exactly 10 digits.'),
    role: z.enum(['donor', 'ngo', 'volunteer'], {
      errorMap: () => ({ message: 'Role must be donor, ngo, or volunteer. Admin accounts cannot be publicly registered.' }),
    }),
    preferredLanguage: z.enum(['en', 'kn', 'hi']).optional().default('en'),
    // Organisation fields for Donor / NGO
    organisationName: z.string().trim().max(160).optional().or(z.literal('')),
    organisationType: z
      .enum(['restaurant', 'hotel', 'canteen', 'event_organiser', 'ngo', 'community_kitchen', 'shelter', 'other'])
      .optional(),
    registrationNumber: z
      .string()
      .trim()
      .min(5, 'Verification / licence reference number is required')
      .max(80),
    verificationDocumentUrl: z
      .string()
      .trim()
      .min(10, 'Verification certificate image is required')
      .max(4500000)
      .refine(
        (val) => /^https?:\/\//.test(val) || /^data:image\/(jpeg|jpg|png|webp|gif);base64,/.test(val),
        'Certificate must be a valid uploaded image URL.'
      ),
    address: z.string().trim().max(300).optional().or(z.literal('')),
    area: z.string().trim().max(100).optional().or(z.literal('')),
    city: z.string().trim().max(100).optional().or(z.literal('')),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    description: z.string().trim().max(600).optional().or(z.literal('')),
    // Optional volunteer fields
    vehicleInfo: z.string().trim().max(120).optional().or(z.literal('')),
    availabilityNote: z.string().trim().max(200).optional().or(z.literal('')),
    serviceArea: z.string().trim().max(120).optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'donor') {
      const digitsOnly = data.registrationNumber.replace(/\s+/g, '');
      if (!/^\d{14}$/.test(digitsOnly)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['registrationNumber'],
          message: 'Donors must enter a valid 14-digit FSSAI Licence / Registration number.',
        });
      }
    }
    if (data.role === 'ngo' && data.registrationNumber.trim().length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationNumber'],
        message: 'NGOs must enter a valid Registration / 80G / Darpan ID (minimum 5 characters).',
      });
    }
    if (data.role === 'volunteer' && data.registrationNumber.trim().length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationNumber'],
        message: 'Volunteers must enter a valid Government ID / Driving Licence number.',
      });
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  preferredLanguage: z.enum(['en', 'kn', 'hi']).optional(),
  vehicleInfo: z.string().trim().max(120).optional().or(z.literal('')),
  availabilityNote: z.string().trim().max(200).optional().or(z.literal('')),
  serviceArea: z.string().trim().max(120).optional().or(z.literal('')),
  organisationName: z.string().trim().min(2).max(160).optional(),
  address: z.string().trim().max(300).optional(),
  area: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  description: z.string().trim().max(600).optional(),
  registrationNumber: z.string().trim().max(80).optional(),
});

const dateStringSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid date/time format' });

export const createDonationSchema = z
  .object({
    title: z.string().trim().min(3, 'Food name must be at least 3 characters').max(140),
    description: z.string().trim().min(10, 'Please provide a short description (at least 10 characters)').max(1200),
    category: z.enum(['cooked_meals', 'bakery', 'produce', 'dairy', 'packaged', 'beverages', 'mixed']),
    quantity: z.coerce.number().positive('Quantity must be greater than zero').max(50000),
    unit: z.enum(['meals', 'kg', 'packs', 'boxes', 'liters', 'trays']),
    preparedAt: dateStringSchema,
    bestBeforeAt: dateStringSchema,
    collectionDeadline: dateStringSchema,
    pickupAddress: z.string().trim().min(5, 'Pickup address is required').max(300),
    area: z.string().trim().max(100).optional().or(z.literal('')),
    city: z.string().trim().max(100).optional().default('Bengaluru'),
    latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
    longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
    imageUrl: z
      .string()
      .trim()
      .max(2500000) // allows safe compressed base64 fallback image or URL
      .optional()
      .or(z.literal('')),
    dietaryTags: z.array(z.string().trim().max(40)).optional().default([]),
    allergens: z.array(z.string().trim().max(40)).optional().default([]),
    instructions: z.string().trim().max(600).optional().or(z.literal('')),
    foodSafetyDeclared: z.literal(true, {
      errorMap: () => ({ message: 'You must confirm the food-safety handling declaration before publishing.' }),
    }),
  })
  .superRefine((data, ctx) => {
    const now = Date.now();
    const prepared = Date.parse(data.preparedAt);
    const bestBefore = Date.parse(data.bestBeforeAt);
    const deadline = Date.parse(data.collectionDeadline);

    if (deadline <= now) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['collectionDeadline'],
        message: 'Collection deadline must be in the future.',
      });
    }
    if (bestBefore < prepared) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['bestBeforeAt'],
        message: 'Best-before time cannot be earlier than preparation time.',
      });
    }
    if (deadline > bestBefore + 60 * 60 * 1000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['collectionDeadline'],
        message: 'Collection deadline should not exceed the best-before time.',
      });
    }
    if ((data.latitude != null) !== (data.longitude != null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['latitude'],
        message: 'Provide both latitude and longitude, or leave both empty.',
      });
    }
  });

export const updateDonationSchema = z.object({
  title: z.string().trim().min(3).max(140).optional(),
  description: z.string().trim().min(10).max(1200).optional(),
  category: z.enum(['cooked_meals', 'bakery', 'produce', 'dairy', 'packaged', 'beverages', 'mixed']).optional(),
  quantity: z.coerce.number().positive().max(50000).optional(),
  unit: z.enum(['meals', 'kg', 'packs', 'boxes', 'liters', 'trays']).optional(),
  preparedAt: dateStringSchema.optional(),
  bestBeforeAt: dateStringSchema.optional(),
  collectionDeadline: dateStringSchema.optional(),
  pickupAddress: z.string().trim().min(5).max(300).optional(),
  area: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  imageUrl: z.string().trim().max(2500000).optional().or(z.literal('')),
  dietaryTags: z.array(z.string().trim().max(40)).optional(),
  allergens: z.array(z.string().trim().max(40)).optional(),
  instructions: z.string().trim().max(600).optional().or(z.literal('')),
  status: z.enum(['cancelled']).optional(),
});

export const createRequestSchema = z.object({
  requestedQuantity: z.coerce.number().positive('Requested quantity must be greater than zero'),
  message: z.string().trim().max(600).optional().or(z.literal('')),
});

export const requestDecisionSchema = z.object({
  decision: z.enum(['accept', 'reject']),
  note: z.string().trim().max(400).optional().or(z.literal('')),
});

export const assignVolunteerSchema = z.object({
  volunteerId: z.string().trim().min(1, 'Volunteer is required'),
  pickupWindowStart: dateStringSchema.optional().or(z.literal('')),
  pickupWindowEnd: dateStringSchema.optional().or(z.literal('')),
  pickupNotes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const updatePickupStatusSchema = z.object({
  status: z.enum(['picked_up', 'cancelled']),
  note: z.string().trim().max(400).optional().or(z.literal('')),
});

export const verifyHandoverSchema = z
  .object({
    token: z.string().trim().optional(),
    code: z.string().trim().optional(),
    requestId: z.string().trim().optional(),
  })
  .refine((data) => Boolean((data.token && data.token.length >= 6) || (data.code && data.code.length >= 6)), {
    message: 'Provide either a scanned QR token or the manual handover code.',
  });

export const verificationDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  reason: z.string().trim().max(400).optional().or(z.literal('')),
});

export const accountStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
  reason: z.string().trim().max(400).optional().or(z.literal('')),
});

export const moderateDonationSchema = z.object({
  action: z.enum(['flag', 'unflag', 'remove']),
  note: z.string().trim().max(400).optional().or(z.literal('')),
});
