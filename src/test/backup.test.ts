import { describe, it, expect, beforeEach } from 'vitest';
import { createBackup, serializeBackup, serializeBackupCode, parseBackup, restoreBackup } from '@/lib/backup';
import { loadSchedule, saveSchedule, loadTasks, saveTasks, type ClassSession, type Task } from '@/lib/data';
import {
  loadAttendanceRecords,
  saveAttendanceRecords,
  loadAttendanceSettings,
  saveAttendanceSettings,
} from '@/lib/attendance';
import { getStoredTheme, STORAGE_KEY as THEME_STORAGE_KEY } from '@/lib/theme';

describe('StudyFlow Backup & Restore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('exports and restores schedule, tasks, notes, attendance, and theme', () => {
    const schedule: ClassSession[] = [
      {
        id: 'c1',
        subject: 'Data Analysis',
        day: 1,
        startTime: '08:00',
        endTime: '09:30',
        colorClass: 'subject-math',
        room: 'LR 301',
      },
    ];
    const tasks: Task[] = [
      {
        id: 'n1',
        title: 'Portal Password',
        description: 'secret123',
        priority: 'low',
        subject: 'Passwords',
        kind: 'note',
        completed: false,
        createdAt: '2026-12-15T10:00:00Z',
      },
    ];

    saveSchedule(schedule);
    saveTasks(tasks);
    saveAttendanceRecords([
      {
        id: 'a1',
        subject: 'Data Analysis',
        date: '2026-12-15',
        attended: false,
        recordedAt: '2026-12-15T10:00:00Z',
      },
    ]);
    saveAttendanceSettings({ defaultMaxAbsences: 4, perSubject: { 'Data Analysis': 3 } });
    localStorage.setItem(THEME_STORAGE_KEY, 'cyberpunk');

    const raw = serializeBackup(createBackup());

    // Simulate a brand new phone/computer with empty storage
    localStorage.clear();
    expect(loadSchedule()).toEqual([]);
    expect(loadTasks()).toEqual([]);

    const parsed = parseBackup(raw);
    const summary = restoreBackup(parsed);

    expect(summary).toEqual(
      expect.objectContaining({
        scheduleCount: 1,
        tasksCount: 1,
        attendanceCount: 1,
      })
    );
    expect(loadSchedule()).toEqual(schedule);
    expect(loadTasks()).toEqual(tasks);
    expect(loadAttendanceRecords()).toHaveLength(1);
    expect(loadAttendanceSettings()).toEqual({
      defaultMaxAbsences: 4,
      perSubject: { 'Data Analysis': 3 },
    });
    expect(getStoredTheme()).toBe('cyberpunk');
  });

  it('rejects invalid JSON or non-StudyFlow files', () => {
    expect(() => parseBackup('not json')).toThrow(/Invalid file format/i);
    expect(() => parseBackup(JSON.stringify({ app: 'OtherApp', data: {} }))).toThrow(
      /not a StudyFlow backup/i
    );
  });

  it('parses chat-safe backup codes (even with line wraps) and smart-quoted JSON from Telegram', () => {
    saveTasks([
      {
        id: 'n1',
        title: 'Emoji & Unicode Note 📝',
        description: 'Pass: café123',
        priority: 'low',
        subject: 'Passwords',
        kind: 'note',
        completed: false,
        createdAt: '2026-12-15T10:00:00Z',
      },
    ]);

    const code = serializeBackupCode(createBackup());
    // Simulate Telegram line-wrapping the code across lines
    const wrappedCode = code.slice(0, 40) + '\n' + code.slice(40, 80) + '  \n' + code.slice(80);
    const parsedFromCode = parseBackup(wrappedCode);
    expect(parsedFromCode.data.tasks[0].title).toBe('Emoji & Unicode Note 📝');

    // Simulate Telegram converting straight quotes to curly quotes
    const rawJson = serializeBackup(createBackup());
    const mangledJson = rawJson.replace(/"/g, '“');
    const parsedFromMangled = parseBackup(mangledJson);
    expect(parsedFromMangled.data.tasks[0].description).toBe('Pass: café123');
  });
});
