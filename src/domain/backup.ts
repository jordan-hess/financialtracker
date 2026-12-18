import type { AppData } from './types'

export const BACKUP_REMINDER_DAYS = 30
const DAY_MS = 86_400_000

/**
 * Remind if the last backup is 30 or more days old. If there has never been
 * a backup, remind once the oldest transaction is 30 or more days old. This
 * way brand-new users aren't nagged on day one.
 */
export function needsBackupReminder(data: AppData, now: Date = new Date()): boolean {
  if (data.transactions.length === 0) return false
  const cutoff = now.getTime() - BACKUP_REMINDER_DAYS * DAY_MS
  if (data.settings.lastBackupAt) return Date.parse(data.settings.lastBackupAt) <= cutoff
  const oldest = Math.min(...data.transactions.map((t) => Date.parse(t.createdAt)))
  return oldest <= cutoff
}
