import { useState, useCallback, lazy, Suspense } from 'react';
import { ThemePicker } from '@/components/ThemePicker';
import { loadTasks, saveTasks, type Task } from '@/lib/data';
import DashboardView from '@/components/StudyFlow/DashboardView';
import PWAInstallPrompt from '@/components/PWAInstallPrompt';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { usePageViewTracking } from '@/hooks/usePageViewTracking';
import { useClassReminders } from '@/hooks/useClassReminders';
import AttendancePrompt from '@/components/StudyFlow/AttendancePrompt';
import BackupModal from '@/components/StudyFlow/BackupModal';
import { Home, CalendarDays, ListChecks, ClipboardCheck, Plus, Download, StickyNote, Infinity as InfinityIcon, ArrowLeftRight, Snowflake } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { SUBJECTS, getSubjectColor } from '@/lib/data';
import { useSchedule } from '@/context/ScheduleContext';

// Lazy-load heavier views — only downloaded when the user taps that tab
const ScheduleView    = lazy(() => import('@/components/StudyFlow/ScheduleView'));
const TasksView       = lazy(() => import('@/components/StudyFlow/TasksView'));
const AttendanceView  = lazy(() => import('@/components/StudyFlow/AttendanceView'));

function TabSpinner() {
  return (
    <div className="flex items-center justify-center py-20 text-muted-foreground">
      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

type Tab = 'dashboard' | 'schedule' | 'tasks' | 'attendance';

export default function Index() {
  const { schedule } = useSchedule();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [tasks, setTasks] = useState<Task[]>(() => loadTasks());
  const { isStandalone } = usePWAInstall();
  const [fabOpen, setFabOpen] = useState(false);
  const [installPromptOpen, setInstallPromptOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);

  // Automatically monitor upcoming classes and trigger 15-minute reminders
  useClassReminders();

  // Track page views on initial load and tab switches
  usePageViewTracking(tab);

  const availableSubjects = Array.from(
    new Set([
      ...schedule.map(s => s.subject).filter(Boolean),
      ...tasks.map(t => t.subject).filter(Boolean),
      ...SUBJECTS,
    ])
  );

  // Quick add form state
  const [qKind, setQKind] = useState<'task' | 'note'>('task');
  const [qTitle, setQTitle] = useState('');
  const [qDesc, setQDesc] = useState('');
  const [qDue, setQDue] = useState('');
  const [qNoTimeLimit, setQNoTimeLimit] = useState(false);
  const [qPriority, setQPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [qSubject, setQSubject] = useState<string>('General');

  const updateTasks = useCallback((updater: (prev: Task[]) => Task[]) => {
    setTasks(prev => {
      const next = updater(prev);
      saveTasks(next);
      return next;
    });
  }, []);

  const toggleTask = useCallback((id: string) => {
    updateTasks(prev => prev.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  }, [updateTasks]);

  const addTask = useCallback((task: Omit<Task, 'id' | 'createdAt' | 'completed'>) => {
    updateTasks(prev => [...prev, { ...task, id: crypto.randomUUID(), createdAt: new Date().toISOString(), completed: false }]);
  }, [updateTasks]);

  const deleteTask = useCallback((id: string) => {
    updateTasks(prev => prev.filter(t => t.id !== id));
  }, [updateTasks]);

  const handleSaveSession = useCallback((taskId: string, duration: number) => {
    updateTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const session = { startTime: new Date().toISOString(), duration };
        return {
          ...t,
          totalTimeSpent: (t.totalTimeSpent || 0) + duration,
          sessions: [...(t.sessions || []), session]
        };
      }
      return t;
    }));
  }, [updateTasks]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qTitle.trim()) return;
    if (!qNoTimeLimit && !qDue) return;
    addTask({
      title: qTitle.trim(),
      description: qDesc.trim(),
      dueDate: qNoTimeLimit || !qDue ? undefined : new Date(qDue).toISOString(),
      priority: qKind === 'note' ? 'low' : qPriority,
      subject: qSubject.trim() || 'General',
      kind: qKind,
    });
    setQTitle(''); setQDesc(''); setQDue(''); setQNoTimeLimit(false); setQKind('task'); setQPriority('medium'); setQSubject(availableSubjects[0] || 'General');
    setFabOpen(false);
  };

  const tabs: { key: Tab; label: string; icon: typeof Home }[] = [
    { key: 'dashboard',  label: 'Home',       icon: Home },
    { key: 'schedule',   label: 'Schedule',   icon: CalendarDays },
    { key: 'tasks',      label: 'Tasks',      icon: ListChecks },
    { key: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  ];

  return (
    <div className="app-bg">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 px-4 pt-3 pb-2 flex items-center justify-between">
        <h1 className="text-lg font-bold font-display tracking-tight relative inline-flex items-center gap-1.5 pt-1">
          <span className="relative inline-block">
            {/* Festive Santa Hat perched on the S */}
            <svg
              viewBox="0 0 32 32"
              aria-hidden="true"
              className="w-5 h-5 absolute -top-2.5 -left-2 -rotate-12 pointer-events-none drop-shadow-sm"
            >
              <path
                d="M7 21 C8 13, 13 7, 22 6 C25 6, 27 8, 25 11 C23 11, 21 12, 20 14 L22 21 Z"
                fill="#e11d48"
              />
              <circle cx="25.5" cy="9.5" r="3" fill="#ffffff" />
              <rect x="4.5" y="19" width="19" height="5" rx="2.5" fill="#ffffff" />
            </svg>
            Study<span className="text-primary">Flow</span>
          </span>
          <Snowflake className="w-3.5 h-3.5 text-sky-400 animate-pulse" aria-hidden="true" />
        </h1>
        <div className="flex items-center gap-2">
          {!isStandalone && (
            <button
              onClick={() => setInstallPromptOpen(true)}
              className="px-2.5 py-1.5 rounded-xl glass-card flex items-center gap-1.5 text-xs font-semibold text-primary hover:bg-secondary transition-all active:scale-95 shadow-sm"
              title="Download & Install App"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          )}
          <button
            onClick={() => setBackupOpen(true)}
            className="w-9 h-9 rounded-xl glass-card flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-all active:scale-95"
            title="Backup & Move Device"
            aria-label="Backup and move device"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
          <ThemePicker />
        </div>
      </header>

      {/* Content */}
      <main className="px-4 pb-24 max-w-lg mx-auto">
        {tab === 'dashboard' && <DashboardView tasks={tasks} onToggleTask={toggleTask} />}
        <Suspense fallback={<TabSpinner />}>
          {tab === 'schedule'   && <ScheduleView />}
          {tab === 'tasks'      && <TasksView tasks={tasks} onToggleTask={toggleTask} onAddTask={addTask} onDeleteTask={deleteTask} onSaveSession={handleSaveSession} />}
          {tab === 'attendance' && <AttendanceView />}
        </Suspense>
      </main>

      {/* FAB */}
      <Dialog open={fabOpen} onOpenChange={setFabOpen}>
        <DialogTrigger asChild>
          <button className="fixed bottom-24 right-5 z-50 w-14 h-14 rounded-2xl bg-primary text-primary-foreground shadow-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform">
            <Plus className="w-6 h-6" />
          </button>
        </DialogTrigger>
        <DialogContent className="rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">
              {qKind === 'note' ? 'Quick Add Note / Reminder' : 'Quick Add Task'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleQuickAdd} className="space-y-3 mt-2">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-secondary/60">
              <button
                type="button"
                onClick={() => { setQKind('task'); setQNoTimeLimit(false); }}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  qKind === 'task'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" /> Task
              </button>
              <button
                type="button"
                onClick={() => { setQKind('note'); setQNoTimeLimit(true); }}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  qKind === 'note'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <StickyNote className="w-3.5 h-3.5" /> Note / Reminder
              </button>
            </div>
            <Input
              placeholder={qKind === 'note' ? 'Note title (e.g. Portal password)' : 'Task title'}
              value={qTitle}
              onChange={e => setQTitle(e.target.value)}
              className="rounded-xl"
              required
            />
            <Textarea
              placeholder={qKind === 'note' ? 'Write your note, password, or reminder...' : 'Description (optional)'}
              value={qDesc}
              onChange={e => setQDesc(e.target.value)}
              className="rounded-xl resize-none"
              rows={qKind === 'note' ? 4 : 2}
            />
            <div className="space-y-2">
              <label className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground cursor-pointer select-none px-1">
                <input
                  type="checkbox"
                  checked={qNoTimeLimit}
                  onChange={e => setQNoTimeLimit(e.target.checked)}
                  className="rounded border-border accent-primary w-4 h-4"
                />
                <span className="flex items-center gap-1.5">
                  <InfinityIcon className="w-3.5 h-3.5 text-primary" />
                  No time limit (keep forever)
                </span>
              </label>
              {!qNoTimeLimit && (
                <Input type="datetime-local" value={qDue} onChange={e => setQDue(e.target.value)} className="rounded-xl" required />
              )}
            </div>
            {qKind === 'task' && (
              <div className="flex gap-2">
                {(['low', 'medium', 'high'] as const).map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setQPriority(p)}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold uppercase tracking-wide transition-colors ${
                      qPriority === p ? `priority-${p} ring-2 ring-current/20` : 'bg-secondary text-secondary-foreground'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex gap-1.5 flex-wrap">
                {availableSubjects.map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setQSubject(s)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-colors ${
                      qSubject === s
                        ? `${getSubjectColor(s)} ring-1 ring-current/20 font-semibold shadow-sm`
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                  >
                    {s.length > 25 ? `${s.slice(0, 22)}...` : s}
                  </button>
                ))}
              </div>
              <Input
                list="quick-task-subject-datalist"
                placeholder="Or type category (e.g. Data Analysis, Passwords)"
                value={qSubject}
                onChange={e => setQSubject(e.target.value)}
                className="rounded-xl h-10"
              />
              <datalist id="quick-task-subject-datalist">
                {availableSubjects.map(s => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <Button type="submit" className="w-full rounded-xl">
              {qKind === 'note' ? 'Save Note' : 'Add Task'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 glass-card rounded-t-2xl border-t border-border/50 px-6 pb-safe">
        <div className="flex items-center justify-around max-w-lg mx-auto h-16">
          {tabs.map(t => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex flex-col items-center gap-1 py-2 px-4 rounded-xl transition-colors ${
                  active ? 'text-primary' : 'text-muted-foreground'
                }`}
              >
                <Icon className={`w-5 h-5 transition-transform ${active ? 'scale-110' : ''}`} />
                <span className="text-[10px] font-semibold uppercase tracking-wider">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Attendance prompt — appears automatically after a class ends */}
      <AttendancePrompt />

      {/* PWA Download / Install Pop-Up */}
      <PWAInstallPrompt
        forceOpen={installPromptOpen}
        onOpenChange={setInstallPromptOpen}
      />

      {/* Backup & Device Migration Modal */}
      <BackupModal open={backupOpen} onOpenChange={setBackupOpen} />
    </div>
  );
}
