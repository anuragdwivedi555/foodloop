import { Router } from 'express';
import {
  register,
  login,
  logout,
  getMe,
  updateProfile,
  listApprovedVolunteers,
} from '../controllers/auth.controller';
import {
  listDonations,
  getDonationById,
  createDonation,
  updateDonation,
  getDonorSummary,
} from '../controllers/donation.controller';
import {
  createRequest,
  getMyRequests,
  decideRequest,
  cancelRequest,
} from '../controllers/request.controller';
import {
  assignVolunteer,
  claimPickup,
  getAvailablePickups,
  getMyPickups,
  updatePickupStatus,
} from '../controllers/pickup.controller';
import {
  createHandoverToken,
  verifyHandover,
  getHandoverStatus,
} from '../controllers/handover.controller';
import {
  getAdminMetrics,
  getVerificationsQueue,
  decideVerification,
  listAllUsers,
  updateAccountStatus,
  moderateDonation,
  getAuditLogs,
} from '../controllers/admin.controller';
import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../controllers/notification.controller';
import { getPublicStats, healthCheck } from '../controllers/public.controller';
import { uploadCertificateImage, uploadFoodImage, uploadImageSchema } from '../controllers/upload.controller';
import { optionalAuth, requireApproved, requireAuth, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { authRateLimiter, qrVerifyRateLimiter } from '../middleware/rateLimit';
import {
  accountStatusSchema,
  assignVolunteerSchema,
  createDonationSchema,
  createRequestSchema,
  loginSchema,
  moderateDonationSchema,
  registerSchema,
  requestDecisionSchema,
  updateDonationSchema,
  updatePickupStatusSchema,
  updateProfileSchema,
  verificationDecisionSchema,
  verifyHandoverSchema,
} from '../validators/schemas';

const router = Router();

// Public health & live DB-backed landing stats
router.get('/health', healthCheck);
router.get('/public/stats', getPublicStats);

// Authentication
router.post('/auth/register', authRateLimiter, validateBody(registerSchema), register);
router.post('/auth/login', authRateLimiter, validateBody(loginSchema), login);
router.post('/auth/logout', logout);
router.get('/auth/me', requireAuth, getMe);
router.patch('/profile', requireAuth, validateBody(updateProfileSchema), updateProfile);

// Approved volunteers list (for donors/admins assigning pickups)
router.get('/volunteers/approved', requireAuth, requireRole('donor', 'admin'), listApprovedVolunteers);

// Verification certificate upload during registration (rate-limited, Cloudinary signed upload)
router.post(
  '/uploads/certificate',
  authRateLimiter,
  validateBody(uploadImageSchema),
  uploadCertificateImage
);

// Food image uploads (Cloudinary signed upload with dev fallback)
router.post(
  '/uploads/image',
  requireAuth,
  requireRole('donor', 'admin'),
  validateBody(uploadImageSchema),
  uploadFoodImage
);

// Donations
router.get('/donations', optionalAuth, listDonations);
router.get('/donations/donor/summary', requireAuth, requireRole('donor', 'admin'), getDonorSummary);
router.get('/donations/:id', optionalAuth, getDonationById);
router.post(
  '/donations',
  requireAuth,
  requireRole('donor'),
  validateBody(createDonationSchema),
  createDonation
);
router.patch(
  '/donations/:id',
  requireAuth,
  requireRole('donor', 'admin'),
  validateBody(updateDonationSchema),
  updateDonation
);
router.post(
  '/donations/:id/requests',
  requireAuth,
  requireRole('ngo'),
  requireApproved,
  validateBody(createRequestSchema),
  createRequest
);

// Requests
router.get('/requests/my', requireAuth, getMyRequests);
router.patch(
  '/requests/:id/decision',
  requireAuth,
  requireRole('donor', 'admin'),
  validateBody(requestDecisionSchema),
  decideRequest
);
router.patch('/requests/:id/cancel', requireAuth, requireRole('ngo', 'admin'), cancelRequest);
router.post(
  '/requests/:id/assign-volunteer',
  requireAuth,
  requireRole('donor', 'admin'),
  validateBody(assignVolunteerSchema),
  assignVolunteer
);

// Pickups
router.get('/pickups/my', requireAuth, getMyPickups);
router.get(
  '/pickups/available',
  requireAuth,
  requireRole('volunteer', 'admin'),
  requireApproved,
  getAvailablePickups
);
router.post(
  '/pickups/requests/:requestId/claim',
  requireAuth,
  requireRole('volunteer'),
  requireApproved,
  claimPickup
);
router.patch(
  '/pickups/:id/status',
  requireAuth,
  requireRole('volunteer', 'donor', 'admin'),
  validateBody(updatePickupStatusSchema),
  updatePickupStatus
);

// QR Handover Verification
router.post('/handovers/:requestId/token', requireAuth, createHandoverToken);
router.get('/handovers/:requestId/status', requireAuth, getHandoverStatus);
router.post(
  '/handovers/verify',
  requireAuth,
  qrVerifyRateLimiter,
  validateBody(verifyHandoverSchema),
  verifyHandover
);

// Notifications
router.get('/notifications', requireAuth, getMyNotifications);
router.patch('/notifications/read-all', requireAuth, markAllNotificationsRead);
router.patch('/notifications/:id/read', requireAuth, markNotificationRead);

// Admin
router.get('/admin/metrics', requireAuth, requireRole('admin'), getAdminMetrics);
router.get('/admin/verifications', requireAuth, requireRole('admin'), getVerificationsQueue);
router.patch(
  '/admin/verifications/:id',
  requireAuth,
  requireRole('admin'),
  validateBody(verificationDecisionSchema),
  decideVerification
);
router.get('/admin/users', requireAuth, requireRole('admin'), listAllUsers);
router.patch(
  '/admin/users/:id/status',
  requireAuth,
  requireRole('admin'),
  validateBody(accountStatusSchema),
  updateAccountStatus
);
router.patch(
  '/admin/donations/:id/moderate',
  requireAuth,
  requireRole('admin'),
  validateBody(moderateDonationSchema),
  moderateDonation
);
router.get('/admin/audit-logs', requireAuth, requireRole('admin'), getAuditLogs);

export default router;
