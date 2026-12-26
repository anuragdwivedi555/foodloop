import { Types } from 'mongoose';
import { Notification, NotificationType } from '../models/Notification';

export interface CreateNotificationInput {
  userId: Types.ObjectId | string;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityType?: string;
  relatedEntityId?: Types.ObjectId | string;
  isDemo?: boolean;
}

export async function notifyUser(input: CreateNotificationInput): Promise<void> {
  try {
    await Notification.create({
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      relatedEntityType: input.relatedEntityType,
      relatedEntityId: input.relatedEntityId ? String(input.relatedEntityId) : undefined,
      isDemo: Boolean(input.isDemo),
    });
  } catch (err) {
    console.error('[Notification Error] Failed to create notification:', err);
  }
}

export async function notifyMany(inputs: CreateNotificationInput[]): Promise<void> {
  await Promise.all(inputs.map((i) => notifyUser(i)));
}
