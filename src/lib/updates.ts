export interface FeatureUpdate {
  id: string;
  title: string;
  howToUse: string;
  date: string;
  badge?: string;
}

/**
 * Ordered newest first. Whenever a new feature is shipped, prepend a new entry
 * with a unique `id` so users get a one-time popup and can review it in Notifications.
 */
export const FEATURE_UPDATES: FeatureUpdate[] = [
  {
    id: '2026-12-29-drag-drop-schedule',
    title: 'Drag & Drop Schedule Swapping',
    howToUse: 'Open Schedule and drag the ⋮⋮ handle on any class onto another class to swap their times while keeping each room.',
    date: 'Dec 29',
    badge: 'New',
  },
  {
    id: '2026-12-15-christmas-theme',
    title: 'Christmas Theme & Snowfall',
    howToUse: 'Tap the theme icon at the top right and select Christmas for a festive look and falling snow on Home.',
    date: 'Dec 15',
  },
  {
    id: '2026-12-15-device-backup',
    title: 'Device Backup & Transfer',
    howToUse: 'Tap the ⇄ icon at the top right to download a backup file and restore your classes, notes, and attendance on another phone or PC.',
    date: 'Dec 15',
  },
  {
    id: '2026-12-15-timeless-notes',
    title: 'Notes & Timeless Reminders',
    howToUse: 'In Tasks, tap + Add and switch to Note / Reminder to save passwords or notes with no time limit, grouped by category in All.',
    date: 'Dec 15',
  },
];

export const LATEST_UPDATE_ID = FEATURE_UPDATES[0]?.id ?? '';
export const LAST_SEEN_UPDATE_KEY = 'studyflow_last_seen_update';

export function hasUnseenUpdate(latestId: string = LATEST_UPDATE_ID): boolean {
  if (!latestId || typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(LAST_SEEN_UPDATE_KEY) !== latestId;
  } catch {
    return false;
  }
}

export function markUpdatesSeen(latestId: string = LATEST_UPDATE_ID): void {
  if (!latestId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(LAST_SEEN_UPDATE_KEY, latestId);
  } catch {
    /* ignore */
  }
}
