import {
  type ClassSession,
  type Task,
  loadSchedule,
  saveSchedule,
  loadTasks,
  saveTasks,
} from './data';
import {
  type AttendanceRecord,
  type AttendanceSettings,
  DEFAULT_ATTENDANCE_SETTINGS,
  loadAttendanceRecords,
  saveAttendanceRecords,
  loadAttendanceSettings,
  saveAttendanceSettings,
} from './attendance';
import {
  type Theme,
  DEFAULT_THEME,
  STORAGE_KEY as THEME_STORAGE_KEY,
  getStoredTheme,
  isValidTheme,
} from './theme';

export interface StudyFlowBackup {
  app: 'StudyFlow';
  version: 1;
  exportedAt: string;
  data: {
    schedule: ClassSession[];
    tasks: Task[];
    attendanceRecords: AttendanceRecord[];
    attendanceSettings: AttendanceSettings;
    theme: Theme;
  };
}

export interface BackupSummary {
  scheduleCount: number;
  tasksCount: number;
  attendanceCount: number;
  exportedAt?: string;
}

/** Snapshot all local StudyFlow data into a portable backup object. */
export function createBackup(): StudyFlowBackup {
  return {
    app: 'StudyFlow',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      schedule: loadSchedule(),
      tasks: loadTasks(),
      attendanceRecords: loadAttendanceRecords(),
      attendanceSettings: loadAttendanceSettings(),
      theme: getStoredTheme(),
    },
  };
}

const BACKUP_CODE_PREFIX = 'STUDYFLOW_BACKUP_V1:';

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function serializeBackup(backup: StudyFlowBackup): string {
  return JSON.stringify(backup, null, 2);
}

/**
 * Create a compact, chat-safe backup string (no quotes or newlines)
 * so Telegram / WhatsApp / SMS never mangle it.
 */
export function serializeBackupCode(backup: StudyFlowBackup = createBackup()): string {
  return `${BACKUP_CODE_PREFIX}${utf8ToBase64(JSON.stringify(backup))}`;
}

function sanitizePastedJson(input: string): string {
  let text = input
    .replace(/^\uFEFF/, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .trim();

  // Strip markdown code fences if present
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  // Normalize curly/smart quotes from messaging apps
  text = text.replace(/[\u201C\u201D\u201E\u201F]/g, '"').replace(/[\u2018\u2019]/g, "'");

  // Trim any stray prefix/suffix around the outer JSON object
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    text = text.slice(firstBrace, lastBrace + 1);
  }

  return text;
}

/** Parse and validate either a StudyFlow JSON backup or a compact backup code. */
export function parseBackup(raw: string): StudyFlowBackup {
  const trimmed = raw.trim();
  let jsonText = trimmed;

  const prefixIdx = trimmed.indexOf(BACKUP_CODE_PREFIX);
  if (prefixIdx !== -1) {
    try {
      const encoded = trimmed
        .slice(prefixIdx + BACKUP_CODE_PREFIX.length)
        .replace(/\s+/g, '');
      jsonText = base64ToUtf8(encoded);
    } catch {
      throw new Error('Invalid StudyFlow backup code. Make sure the entire code was copied.');
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    try {
      parsed = JSON.parse(sanitizePastedJson(jsonText));
    } catch {
      throw new Error('Invalid file format. Please choose a valid StudyFlow JSON backup or backup code.');
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup structure.');
  }

  const candidate = parsed as Record<string, unknown>;
  if (candidate.app !== 'StudyFlow' || !candidate.data || typeof candidate.data !== 'object') {
    throw new Error('This file is not a StudyFlow backup.');
  }

  const data = candidate.data as Record<string, unknown>;
  const schedule = Array.isArray(data.schedule) ? (data.schedule as ClassSession[]) : [];
  const tasks = Array.isArray(data.tasks) ? (data.tasks as Task[]) : [];
  const attendanceRecords = Array.isArray(data.attendanceRecords)
    ? (data.attendanceRecords as AttendanceRecord[])
    : [];

  const rawSettings =
    data.attendanceSettings && typeof data.attendanceSettings === 'object'
      ? (data.attendanceSettings as Partial<AttendanceSettings>)
      : {};
  const defMax = Number(rawSettings.defaultMaxAbsences);
  const attendanceSettings: AttendanceSettings = {
    defaultMaxAbsences:
      Number.isFinite(defMax) && defMax > 0
        ? defMax
        : DEFAULT_ATTENDANCE_SETTINGS.defaultMaxAbsences,
    perSubject:
      rawSettings.perSubject && typeof rawSettings.perSubject === 'object'
        ? rawSettings.perSubject
        : {},
  };

  const theme: Theme =
    typeof data.theme === 'string' && isValidTheme(data.theme) ? data.theme : DEFAULT_THEME;

  return {
    app: 'StudyFlow',
    version: 1,
    exportedAt:
      typeof candidate.exportedAt === 'string'
        ? candidate.exportedAt
        : new Date().toISOString(),
    data: {
      schedule,
      tasks,
      attendanceRecords,
      attendanceSettings,
      theme,
    },
  };
}

/** Persist a validated backup into localStorage. */
export function restoreBackup(backup: StudyFlowBackup): BackupSummary {
  saveSchedule(backup.data.schedule);
  saveTasks(backup.data.tasks);
  saveAttendanceRecords(backup.data.attendanceRecords);
  saveAttendanceSettings(backup.data.attendanceSettings);

  try {
    if (typeof window !== 'undefined' && isValidTheme(backup.data.theme)) {
      window.localStorage.setItem(THEME_STORAGE_KEY, backup.data.theme);
    }
  } catch {
    /* ignore */
  }

  return {
    scheduleCount: backup.data.schedule.length,
    tasksCount: backup.data.tasks.length,
    attendanceCount: backup.data.attendanceRecords.length,
    exportedAt: backup.exportedAt,
  };
}

/** Trigger a browser download of the StudyFlow backup JSON file. */
export function downloadBackupFile(backup: StudyFlowBackup = createBackup()): string {
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `studyflow-backup-${datePart}.json`;
  const blob = new Blob([serializeBackup(backup)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}
