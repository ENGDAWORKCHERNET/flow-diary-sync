import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { swapClassSlots, saveSchedule, loadSchedule, type ClassSession } from '@/lib/data';
import { ScheduleProvider } from '@/context/ScheduleContext';
import { AttendanceProvider } from '@/context/AttendanceContext';
import ScheduleView from '@/components/StudyFlow/ScheduleView';
import { toast } from 'sonner';

describe('Schedule Drag-and-Drop Swap', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('swaps day and time of two classes while keeping each class room unchanged', () => {
    const initial: ClassSession[] = [
      {
        id: 'co',
        subject: 'Computer Organization',
        day: 1,
        startTime: '14:00',
        endTime: '15:30',
        colorClass: 'subject-math',
        room: 'LR 301',
      },
      {
        id: 'web2',
        subject: 'Web 2',
        day: 1,
        startTime: '15:30',
        endTime: '17:00',
        colorClass: 'subject-web',
        room: 'LR 305',
      },
    ];

    const result = swapClassSlots(initial, 'web2', 'co');
    expect(result.success).toBe(true);

    const updatedWeb2 = result.schedule!.find(s => s.id === 'web2')!;
    const updatedCo = result.schedule!.find(s => s.id === 'co')!;

    // Web 2 moved to Computer Organization's 2:00 PM slot, keeping LR 305
    expect(updatedWeb2.day).toBe(1);
    expect(updatedWeb2.startTime).toBe('14:00');
    expect(updatedWeb2.endTime).toBe('15:30');
    expect(updatedWeb2.room).toBe('LR 305');

    // Computer Organization moved to 3:30 PM slot, keeping LR 301
    expect(updatedCo.day).toBe(1);
    expect(updatedCo.startTime).toBe('15:30');
    expect(updatedCo.endTime).toBe('17:00');
    expect(updatedCo.room).toBe('LR 301');
  });

  it('swaps classes in ScheduleView when dragging Web 2 onto Computer Organization', () => {
    const initial: ClassSession[] = [
      {
        id: 'co',
        subject: 'Computer Organization',
        day: 1,
        startTime: '14:00',
        endTime: '15:30',
        colorClass: 'subject-math',
        room: 'LR 301',
      },
      {
        id: 'web2',
        subject: 'Web 2',
        day: 1,
        startTime: '15:30',
        endTime: '17:00',
        colorClass: 'subject-web',
        room: 'LR 305',
      },
    ];
    saveSchedule(initial);

    render(
      <ScheduleProvider>
        <AttendanceProvider>
          <ScheduleView />
        </AttendanceProvider>
      </ScheduleProvider>
    );

    const webCard = screen.getByText('Web 2').closest('[data-drop-class-id]')!;
    const coCard = screen.getByText('Computer Organization').closest('[data-drop-class-id]')!;

    const dataTransfer = {
      data: {} as Record<string, string>,
      effectAllowed: 'move',
      setData(k: string, v: string) {
        this.data[k] = v;
      },
      getData(k: string) {
        return this.data[k] ?? '';
      },
    };

    fireEvent.dragStart(webCard, { dataTransfer });
    fireEvent.dragOver(coCard, { dataTransfer });
    fireEvent.drop(coCard, { dataTransfer });

    const persisted = loadSchedule();
    const web2 = persisted.find(s => s.id === 'web2')!;
    const co = persisted.find(s => s.id === 'co')!;

    expect(web2.startTime).toBe('14:00');
    expect(web2.room).toBe('LR 305');
    expect(co.startTime).toBe('15:30');
    expect(co.room).toBe('LR 301');
  });

  it('restores original times when Undo is clicked in the swap toast', () => {
    const successSpy = vi.spyOn(toast, 'success');
    const initial: ClassSession[] = [
      {
        id: 'co',
        subject: 'Computer Organization',
        day: 1,
        startTime: '14:00',
        endTime: '15:30',
        colorClass: 'subject-math',
        room: 'LR 301',
      },
      {
        id: 'web2',
        subject: 'Web 2',
        day: 1,
        startTime: '15:30',
        endTime: '17:00',
        colorClass: 'subject-web',
        room: 'LR 305',
      },
    ];
    saveSchedule(initial);

    render(
      <ScheduleProvider>
        <AttendanceProvider>
          <ScheduleView />
        </AttendanceProvider>
      </ScheduleProvider>
    );

    const webCard = screen.getByText('Web 2').closest('[data-drop-class-id]')!;
    const coCard = screen.getByText('Computer Organization').closest('[data-drop-class-id]')!;
    const dataTransfer = {
      data: {} as Record<string, string>,
      effectAllowed: 'move',
      setData(k: string, v: string) {
        this.data[k] = v;
      },
      getData(k: string) {
        return this.data[k] ?? '';
      },
    };

    fireEvent.dragStart(webCard, { dataTransfer });
    fireEvent.dragOver(coCard, { dataTransfer });
    fireEvent.drop(coCard, { dataTransfer });

    // Confirm swapped first
    expect(loadSchedule().find(s => s.id === 'web2')!.startTime).toBe('14:00');

    // Trigger the Undo action from the toast call
    const lastToastArgs = successSpy.mock.calls.at(-1)?.[1] as { action?: { onClick: () => void } };
    expect(lastToastArgs?.action?.onClick).toBeTypeOf('function');
    lastToastArgs.action!.onClick();

    // Original times restored
    expect(loadSchedule().find(s => s.id === 'web2')!.startTime).toBe('15:30');
    expect(loadSchedule().find(s => s.id === 'co')!.startTime).toBe('14:00');
  });
});
