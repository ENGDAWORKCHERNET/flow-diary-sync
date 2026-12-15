import { useState, useMemo } from 'react';
import { type Task, SUBJECTS, getSubjectColor, isOverdue } from '@/lib/data';
import { useSchedule } from '@/context/ScheduleContext';
import {
  CheckCircle2,
  Plus,
  Trash2,
  StickyNote,
  Infinity as InfinityIcon,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  ListChecks,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import TaskDetailView from './TaskDetailView';

type Filter = 'all' | 'active' | 'notes' | 'overdue' | 'completed';

interface Props {
  tasks: Task[];
  onToggleTask: (id: string) => void;
  onAddTask: (task: Omit<Task, 'id' | 'createdAt' | 'completed'>) => void;
  onDeleteTask: (id: string) => void;
  onSaveSession: (taskId: string, duration: number) => void;
}

function sortTasks(list: Task[]): Task[] {
  return [...list].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const aHasDue = Boolean(a.dueDate);
    const bHasDue = Boolean(b.dueDate);
    if (aHasDue && bHasDue) {
      return new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime();
    }
    if (aHasDue !== bHasDue) return aHasDue ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export default function TasksView({ tasks, onToggleTask, onAddTask, onDeleteTask, onSaveSession }: Props) {
  const { schedule } = useSchedule();
  const [filter, setFilter] = useState<Filter>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [kind, setKind] = useState<'task' | 'note'>('task');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [noTimeLimit, setNoTimeLimit] = useState(false);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [subject, setSubject] = useState<string>('General');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const availableSubjects = useMemo(
    () =>
      Array.from(
        new Set([
          ...schedule.map(s => s.subject).filter(Boolean),
          ...tasks.map(t => t.subject).filter(Boolean),
          ...SUBJECTS,
        ])
      ),
    [schedule, tasks]
  );

  const filtered = useMemo(() => {
    const matching = tasks.filter(t => {
      if (filter === 'active') return !t.completed;
      if (filter === 'notes') return t.kind === 'note' || !t.dueDate;
      if (filter === 'overdue') return isOverdue(t);
      if (filter === 'completed') return t.completed;
      return true;
    });
    return sortTasks(matching);
  }, [tasks, filter]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of filtered) {
      const cat = (t.subject || 'General').trim() || 'General';
      const existing = map.get(cat);
      if (existing) {
        existing.push(t);
      } else {
        map.set(cat, [t]);
      }
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const selectedTask = tasks.find(t => t.id === selectedTaskId) || null;

  const handleKindChange = (nextKind: 'task' | 'note') => {
    setKind(nextKind);
    if (nextKind === 'note') {
      setNoTimeLimit(true);
    } else {
      setNoTimeLimit(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!noTimeLimit && !dueDate) return;

    onAddTask({
      title: title.trim(),
      description: description.trim(),
      dueDate: noTimeLimit || !dueDate ? undefined : new Date(dueDate).toISOString(),
      priority: kind === 'note' ? 'low' : priority,
      subject: subject.trim() || 'General',
      kind,
    });
    setTitle('');
    setDescription('');
    setDueDate('');
    setNoTimeLimit(false);
    setKind('task');
    setPriority('medium');
    setSubject(SUBJECTS[0]);
    setDialogOpen(false);
  };

  const toggleCategory = (category: string) => {
    setCollapsedCategories(prev => ({ ...prev, [category]: !prev[category] }));
  };

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'notes', label: 'Notes' },
    { key: 'overdue', label: 'Overdue' },
    { key: 'completed', label: 'Done' },
  ];

  const renderTaskCard = (t: Task) => {
    const isNote = t.kind === 'note';
    return (
      <div
        key={t.id}
        onClick={() => setSelectedTaskId(t.id)}
        className={`cursor-pointer active:scale-[0.98] glass-card p-4 flex items-start gap-3 transition-all ${t.completed ? 'opacity-60' : 'hover:shadow-md hover:border-primary/20'}`}
      >
        <button onClick={(e) => { e.stopPropagation(); onToggleTask(t.id); }} className="mt-0.5 shrink-0">
          {isNote && !t.completed ? (
            <StickyNote className="w-5 h-5 text-primary/70 hover:text-primary transition-colors" />
          ) : (
            <CheckCircle2 className={`w-5 h-5 transition-colors ${t.completed ? 'text-primary' : 'text-muted-foreground/30'}`} />
          )}
        </button>
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-medium ${t.completed ? 'line-through text-muted-foreground' : ''}`}>{t.title}</p>
          {t.description && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 whitespace-pre-line">{t.description}</p>
          )}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <span className={`${getSubjectColor(t.subject)} text-[10px] font-medium px-2 py-0.5 rounded-full`}>
              {t.subject}
            </span>
            {isNote ? (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                NOTE
              </span>
            ) : (
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                isOverdue(t) ? 'priority-high' : `priority-${t.priority}`
              }`}>
                {isOverdue(t) ? 'OVERDUE' : t.priority.toUpperCase()}
              </span>
            )}
            <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1">
              {t.dueDate ? (
                new Date(t.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
              ) : (
                <>
                  <InfinityIcon className="w-3 h-3" />
                  No time limit
                </>
              )}
            </span>
          </div>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onDeleteTask(t.id); }} className="shrink-0 text-muted-foreground/40 hover:text-destructive transition-colors">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="glass-card p-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold font-display">Tasks & Notes</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {tasks.filter(t => !t.completed).length} active · {tasks.filter(t => t.kind === 'note' || !t.dueDate).length} notes
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="rounded-xl gap-1.5">
              <Plus className="w-4 h-4" /> Add
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-display">
                {kind === 'note' ? 'New Note / Reminder' : 'New Task'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-3 mt-2">
              {/* Type Toggle: Task vs Note */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-secondary/60">
                <button
                  type="button"
                  onClick={() => handleKindChange('task')}
                  className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    kind === 'task'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" /> Task
                </button>
                <button
                  type="button"
                  onClick={() => handleKindChange('note')}
                  className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    kind === 'note'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <StickyNote className="w-3.5 h-3.5" /> Note / Reminder
                </button>
              </div>

              <Input
                placeholder={kind === 'note' ? 'Note title (e.g. Portal password, Exam topic)' : 'Task title'}
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="rounded-xl"
                required
              />
              <Textarea
                placeholder={
                  kind === 'note'
                    ? 'Write your note, password, or long-term reminder...'
                    : 'Description (optional)'
                }
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="rounded-xl resize-none"
                rows={kind === 'note' ? 4 : 2}
              />

              {/* No Time Limit Toggle + Optional Due Date */}
              <div className="space-y-2">
                <label className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground cursor-pointer select-none px-1">
                  <input
                    type="checkbox"
                    checked={noTimeLimit}
                    onChange={e => setNoTimeLimit(e.target.checked)}
                    className="rounded border-border accent-primary w-4 h-4"
                  />
                  <span className="flex items-center gap-1.5">
                    <InfinityIcon className="w-3.5 h-3.5 text-primary" />
                    No time limit (keep forever)
                  </span>
                </label>

                {!noTimeLimit && (
                  <Input
                    type="datetime-local"
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                    className="rounded-xl"
                    required
                  />
                )}
              </div>

              {kind === 'task' && (
                <div className="flex gap-2">
                  {(['low', 'medium', 'high'] as const).map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`flex-1 py-2 rounded-xl text-xs font-semibold uppercase tracking-wide transition-colors ${
                        priority === p ? `priority-${p} ring-2 ring-current/20` : 'bg-secondary text-secondary-foreground'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
                  Category / Subject
                </p>
                <div className="flex gap-1.5 flex-wrap">
                  {availableSubjects.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSubject(s)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-colors ${
                        subject === s
                          ? `${getSubjectColor(s)} ring-1 ring-current/20 font-semibold shadow-sm`
                          : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                      }`}
                    >
                      {s.length > 25 ? `${s.slice(0, 22)}...` : s}
                    </button>
                  ))}
                </div>
                <Input
                  list="tasks-subject-datalist"
                  placeholder="Or type category (e.g. Data Analysis, Passwords)"
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  className="rounded-xl h-10"
                />
                <datalist id="tasks-subject-datalist">
                  {availableSubjects.map(s => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <Button type="submit" className="w-full rounded-xl">
                {kind === 'note' ? 'Save Note' : 'Create Task'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-1 px-1">
        {filters.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === f.key
                ? 'bg-primary text-primary-foreground shadow-md'
                : 'glass-card text-muted-foreground hover:text-foreground'
            }`}
          >
            {f.label}
            {f.key === 'overdue' && tasks.filter(isOverdue).length > 0 && (
              <span className="ml-1.5 bg-destructive text-destructive-foreground rounded-full px-1.5 text-[10px]">
                {tasks.filter(isOverdue).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Task & Note List */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="glass-card p-8 text-center space-y-3 animate-fade-in my-2">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
              <Plus className="w-6 h-6" />
            </div>
            <div>
              <p className="font-display font-semibold text-base">
                {tasks.length === 0 ? 'No Tasks or Notes Yet' : 'Nothing Found'}
              </p>
              <p className="text-xs text-muted-foreground max-w-xs mx-auto mt-1">
                {tasks.length === 0
                  ? 'Add a homework task, a long-term reminder, or save a note without a time limit.'
                  : 'No items match the active filter.'}
              </p>
            </div>
            {tasks.length === 0 && (
              <Button onClick={() => setDialogOpen(true)} size="sm" className="rounded-xl gap-1.5 shadow-sm">
                <Plus className="w-4 h-4" />
                <span>Create Your First Entry</span>
              </Button>
            )}
          </div>
        )}

        {filter === 'all' ? (
          <div className="space-y-4">
            {groupedByCategory.map(([category, items]) => {
              const isCollapsed = Boolean(collapsedCategories[category]);
              return (
                <div key={category} className="space-y-2">
                  <button
                    type="button"
                    onClick={() => toggleCategory(category)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-secondary/40 hover:bg-secondary/60 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FolderOpen className="w-4 h-4 text-primary shrink-0" />
                      <span className={`${getSubjectColor(category)} text-[11px] font-bold px-2.5 py-0.5 rounded-full truncate`}>
                        {category}
                      </span>
                      <span className="text-xs font-semibold text-muted-foreground">
                        ({items.length})
                      </span>
                    </div>
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                    )}
                  </button>

                  {!isCollapsed && (
                    <div className="space-y-2 pl-1">
                      {items.map(renderTaskCard)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(renderTaskCard)}
          </div>
        )}
      </div>

      <Dialog open={!!selectedTaskId} onOpenChange={(open) => !open && setSelectedTaskId(null)}>
        <DialogContent className="rounded-2xl max-h-[85vh] overflow-y-auto w-[92vw] sm:max-w-md">
          <DialogHeader className="sr-only">
            <DialogTitle>Task Details</DialogTitle>
          </DialogHeader>
          {selectedTask && (
            <TaskDetailView
              task={selectedTask}
              onSaveSession={onSaveSession}
              onToggleComplete={(id) => { onToggleTask(id); }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
