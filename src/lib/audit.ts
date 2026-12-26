import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { UserProfile } from '../types';

export async function recordAuditLog(
  profile: UserProfile | null,
  action: string,
  resourceType: string,
  resourceId: string,
  details: string
): Promise<void> {
  if (!profile) return;
  try {
    await addDoc(collection(db, 'auditLogs'), {
      actorUid: profile.uid,
      actorEmail: profile.email,
      actorRole: profile.role,
      action: action.slice(0, 120),
      resourceType: resourceType.slice(0, 80),
      resourceId: resourceId.slice(0, 128),
      details: details.slice(0, 950),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function recordTimelineEvent(
  profile: UserProfile | null,
  caseId: string,
  eventType: string,
  title: string,
  details: string
): Promise<void> {
  if (!profile || !caseId) return;
  try {
    await addDoc(collection(db, 'timelineEvents'), {
      caseId: caseId.slice(0, 128),
      eventType: eventType.slice(0, 60),
      title: title.slice(0, 190),
      details: details.slice(0, 950),
      actorName: profile.displayName.slice(0, 120),
      actorUid: profile.uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Timeline write skipped:', err);
  }
}

export async function createNotification(
  recipientUid: string,
  title: string,
  message: string,
  severity: 'info' | 'warning' | 'critical' = 'info',
  caseId?: string
): Promise<void> {
  if (!recipientUid) return;
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientUid,
      title: title.slice(0, 190),
      message: message.slice(0, 580),
      severity,
      read: false,
      ...(caseId ? { caseId: caseId.slice(0, 128) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification write skipped:', err);
  }
}
