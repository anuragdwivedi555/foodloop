import { Types } from 'mongoose';
import { AuditLog } from '../models/AuditLog';

export interface AuditEntryInput {
  actorId?: Types.ObjectId | string;
  actorRole?: string;
  actorName?: string;
  action: string;
  entityType: string;
  entityId?: Types.ObjectId | string;
  note?: string;
  metadata?: Record<string, unknown>;
  isDemo?: boolean;
}

export async function recordAudit(entry: AuditEntryInput): Promise<void> {
  try {
    await AuditLog.create({
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      actorName: entry.actorName,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ? String(entry.entityId) : undefined,
      note: entry.note,
      metadata: entry.metadata,
      isDemo: Boolean(entry.isDemo),
    });
  } catch (err) {
    console.error('[AuditLog Error] Failed to write audit log:', err);
  }
}
