import { describe, it, expect, beforeEach } from 'vitest';
import { createBackup, serializeBackup, parseBackup, restoreBackup } from '@/lib/backup';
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
});
