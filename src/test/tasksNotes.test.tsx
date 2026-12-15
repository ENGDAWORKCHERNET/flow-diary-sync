import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TasksView from '@/components/StudyFlow/TasksView';
import { ScheduleProvider } from '@/context/ScheduleContext';
import { isOverdue, type Task } from '@/lib/data';

describe('TasksView Notes, Timeless Reminders & Category Grouping', () => {
  it('never marks a note or task without a dueDate as overdue', () => {
    const timelessNote: Task = {
      id: 'n1',
      title: 'WiFi Password',
      description: 'CampusGuest2026',
      priority: 'low',
      subject: 'Passwords',
      kind: 'note',
      completed: false,
      createdAt: '2026-01-01T00:00:00Z',
    };

    expect(isOverdue(timelessNote)).toBe(false);
  });

  it('groups tasks and notes by their category/subject in the All section', () => {
    const sampleTasks: Task[] = [
      {
        id: 't1',
        title: 'Regression Homework',
        description: 'Chapter 4 exercises',
        dueDate: '2026-12-20T10:00:00Z',
        priority: 'high',
        subject: 'Data Analysis',
        kind: 'task',
        completed: false,
        createdAt: '2026-12-10T10:00:00Z',
      },
      {
        id: 'n1',
        title: 'Jupyter Notebook Token',
        description: 'token=abc123',
        priority: 'low',
        subject: 'Data Analysis',
        kind: 'note',
        completed: false,
        createdAt: '2026-12-11T10:00:00Z',
      },
      {
        id: 'n2',
        title: 'Portal Password',
        description: 'mySecretPass!',
        priority: 'low',
        subject: 'Passwords',
        kind: 'note',
        completed: false,
        createdAt: '2026-12-12T10:00:00Z',
      },
    ];

    render(
      <ScheduleProvider>
        <TasksView
          tasks={sampleTasks}
          onToggleTask={vi.fn()}
          onAddTask={vi.fn()}
          onDeleteTask={vi.fn()}
          onSaveSession={vi.fn()}
        />
      </ScheduleProvider>
    );

    // Category headers with counts in All view
    expect(screen.getByText('(2)')).toBeInTheDocument();
    expect(screen.getByText('(1)')).toBeInTheDocument();
    expect(screen.getByText('Regression Homework')).toBeInTheDocument();
    expect(screen.getByText('Jupyter Notebook Token')).toBeInTheDocument();
    expect(screen.getByText('Portal Password')).toBeInTheDocument();
    expect(screen.getAllByText('No time limit').length).toBe(2);
  });

  it('allows creating a note with no time limit via the Add modal', () => {
    const onAddTask = vi.fn();

    render(
      <ScheduleProvider>
        <TasksView
          tasks={[]}
          onToggleTask={vi.fn()}
          onAddTask={onAddTask}
          onDeleteTask={vi.fn()}
          onSaveSession={vi.fn()}
        />
      </ScheduleProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /add/i }));
    fireEvent.click(screen.getByRole('button', { name: /note \/ reminder/i }));

    fireEvent.change(screen.getByPlaceholderText(/note title/i), {
      target: { value: 'Student Portal Login' },
    });
    fireEvent.change(screen.getByPlaceholderText(/write your note/i), {
      target: { value: 'user: michael\npass: 1234' },
    });
    fireEvent.change(screen.getByPlaceholderText(/or type category/i), {
      target: { value: 'Data Analysis' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save note/i }));

    expect(onAddTask).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Student Portal Login',
        description: 'user: michael\npass: 1234',
        subject: 'Data Analysis',
        kind: 'note',
        dueDate: undefined,
      })
    );
  });
});
