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

export function serializeBackup(backup: StudyFlowBackup): string {
  return JSON.stringify(backup, null, 2);
}

/** Parse and validate a StudyFlow backup JSON string. */
export function parseBackup(raw: string): StudyFlowBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid file format. Please choose a valid StudyFlow JSON backup.');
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
