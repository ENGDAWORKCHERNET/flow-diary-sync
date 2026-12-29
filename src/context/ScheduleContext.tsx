import { createContext, useContext, useState, useCallback, useMemo, useEffect, useRef, type ReactNode } from 'react';
import {
  type ClassSession,
  SCHEDULE,
  loadSchedule,
  saveSchedule,
  checkScheduleOverlap,
  swapClassSlots,
  getTodayClasses as getTodayClassesHelper,
  getNextClass as getNextClassHelper,
  getCurrentClass as getCurrentClassHelper,
} from '@/lib/data';
import { syncScheduleWithServer } from '@/lib/notifications';

export interface ScheduleContextType {
  schedule: ClassSession[];
  addClass: (newSession: Omit<ClassSession, 'id'>) => { success: boolean; error?: string; id?: string };
  updateClass: (id: string, updatedSession: Omit<ClassSession, 'id'>) => { success: boolean; error?: string };
  swapClasses: (idA: string, idB: string) => { success: boolean; error?: string };
  moveClassToDay: (id: string, targetDay: number) => { success: boolean; error?: string };
  deleteClass: (id: string) => { success: boolean };
  resetToDefault: () => void;
  getTodayClasses: () => ClassSession[];
  getNextClass: (customNow?: Date) => { session: ClassSession; minutesUntil: number } | null;
  getCurrentClass: (customNow?: Date) => ClassSession | null;
}

const ScheduleContext = createContext<ScheduleContextType | undefined>(undefined);

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const [schedule, setSchedule] = useState<ClassSession[]>(() => loadSchedule());
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;

  // Keep the server's push subscription record in sync whenever schedule changes
  useEffect(() => {
    syncScheduleWithServer(schedule);
  }, [schedule]);

  const addClass = useCallback((newSession: Omit<ClassSession, 'id'>) => {
    const overlapResult = checkScheduleOverlap(schedule, newSession);
    if (overlapResult.hasOverlap) {
      return { success: false, error: overlapResult.error };
    }

    const id = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `class_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const fullSession: ClassSession = { ...newSession, id };

    setSchedule(prev => {
      const updated = [...prev, fullSession];
      saveSchedule(updated);
      return updated;
    });

    return { success: true, id };
  }, [schedule]);

  const updateClass = useCallback((id: string, updatedSession: Omit<ClassSession, 'id'>) => {
    const overlapResult = checkScheduleOverlap(schedule, { ...updatedSession, id });
    if (overlapResult.hasOverlap) {
      return { success: false, error: overlapResult.error };
    }

    setSchedule(prev => {
      const updated = prev.map(s => (s.id === id ? { ...updatedSession, id } : s));
      saveSchedule(updated);
      return updated;
    });

    return { success: true };
  }, [schedule]);

  const deleteClass = useCallback((id: string) => {
    setSchedule(prev => {
      const updated = prev.filter(s => s.id !== id);
      saveSchedule(updated);
      return updated;
    });
    return { success: true };
  }, []);

  const swapClasses = useCallback((idA: string, idB: string) => {
    const result = swapClassSlots(scheduleRef.current, idA, idB);
    if (!result.success || !result.schedule) {
      return { success: false, error: result.error };
    }
    scheduleRef.current = result.schedule;
    setSchedule(result.schedule);
    saveSchedule(result.schedule);
    return { success: true };
  }, []);

  const moveClassToDay = useCallback((id: string, targetDay: number) => {
    const current = scheduleRef.current;
    const target = current.find(s => s.id === id);
    if (!target) return { success: false, error: 'Class not found.' };
    if (target.day === targetDay) return { success: true };

    const overlapResult = checkScheduleOverlap(current, {
      day: targetDay,
      startTime: target.startTime,
      endTime: target.endTime,
      id,
    });
    if (overlapResult.hasOverlap) {
      return { success: false, error: overlapResult.error };
    }

    const updated = current.map(s => (s.id === id ? { ...s, day: targetDay } : s));
    scheduleRef.current = updated;
    setSchedule(updated);
    saveSchedule(updated);
    return { success: true };
  }, []);

  const resetToDefault = useCallback(() => {
    setSchedule(SCHEDULE);
    saveSchedule(SCHEDULE);
  }, []);

  const getTodayClasses = useCallback(() => {
    return getTodayClassesHelper(schedule);
  }, [schedule]);

  const getNextClass = useCallback((customNow?: Date) => {
    return getNextClassHelper(schedule, customNow);
  }, [schedule]);

  const getCurrentClass = useCallback((customNow?: Date) => {
    return getCurrentClassHelper(schedule, customNow);
  }, [schedule]);

  const value = useMemo(() => ({
    schedule,
    addClass,
    updateClass,
    swapClasses,
    moveClassToDay,
    deleteClass,
    resetToDefault,
    getTodayClasses,
    getNextClass,
    getCurrentClass,
  }), [
    schedule,
    addClass,
    updateClass,
    swapClasses,
    moveClassToDay,
    deleteClass,
    resetToDefault,
    getTodayClasses,
    getNextClass,
    getCurrentClass,
  ]);

  return (
    <ScheduleContext.Provider value={value}>
      {children}
    </ScheduleContext.Provider>
  );
}

export function useSchedule() {
  const context = useContext(ScheduleContext);
  if (!context) {
    throw new Error('useSchedule must be used within a ScheduleProvider');
  }
  return context;
}
