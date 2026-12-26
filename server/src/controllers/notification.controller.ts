import { Request, Response } from 'express';
import { Notification } from '../models/Notification';
import { AppError, asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { isValidObjectId } from '../utils/crypto';

export const getMyNotifications = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!._id;
  const [items, unreadCount] = await Promise.all([
    Notification.find({ userId }).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ userId, readAt: null }),
  ]);

  return sendSuccess(res, {
    unreadCount,
    items: items.map((n) => ({
      id: String(n._id),
      type: n.type,
      title: n.title,
      message: n.message,
      readAt: n.readAt,
      relatedEntityType: n.relatedEntityType,
      relatedEntityId: n.relatedEntityId,
      isDemo: n.isDemo,
      createdAt: n.createdAt,
    })),
  });
});

export const markNotificationRead = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new AppError(400, 'Invalid notification ID.', 'INVALID_ID');
  }

  await Notification.findOneAndUpdate(
    { _id: id, userId: req.user!._id, readAt: null },
    { $set: { readAt: new Date() } }
  );

  return sendSuccess(res, { read: true });
});

export const markAllNotificationsRead = asyncHandler(async (req: Request, res: Response) => {
  await Notification.updateMany(
    { userId: req.user!._id, readAt: null },
    { $set: { readAt: new Date() } }
  );

  return sendSuccess(res, { allRead: true });
});
