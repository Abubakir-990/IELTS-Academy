/** Pure scheduling logic for daily study reminders (unit-tested). */

export interface ReminderCandidate {
  timezone: string;
  reminderTime: string; // "HH:MM" or "HH:MM:SS"
  lastActiveDate: string | null; // yyyy-mm-dd in the learner's zone
  lastReminderAt: string | null; // ISO timestamp of the latest daily_reminder notification
}

function localParts(timezone: string, now: Date): { date: string; minutes: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
    return { date: `${get("year")}-${get("month")}-${get("day")}`, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
  } catch {
    return { date: now.toISOString().slice(0, 10), minutes: now.getUTCHours() * 60 + now.getUTCMinutes() };
  }
}

/**
 * Due when, in the learner's own time zone: the reminder time has passed today,
 * they haven't studied today, and they haven't already been reminded today.
 */
export function isReminderDue(c: ReminderCandidate, now = new Date()): boolean {
  const { date, minutes } = localParts(c.timezone, now);
  const [h, m] = c.reminderTime.split(":").map(Number);
  if (minutes < (h ?? 19) * 60 + (m ?? 0)) return false;
  if (c.lastActiveDate === date) return false;
  if (c.lastReminderAt && localParts(c.timezone, new Date(c.lastReminderAt)).date === date) return false;
  return true;
}
