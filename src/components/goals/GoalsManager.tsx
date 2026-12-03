'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  ProgressBar,
} from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/api-client';
import { formatDate, formatDateTime, formatMinutes } from '@/lib/format';
import { localToUtc, toLocalDate, toLocalTime } from '@/lib/timezone';
import type { GoalCategory, GoalMilestoneRow, GoalStatus, GoalTaskRow } from '@/server/db/types';
import type { GoalDto } from '@/server/services/goals';
import { useCreateParam } from './useCreateParam';

const CATEGORY: Record<GoalCategory, string> = {
  skill: 'Skill',
  project: 'Project',
  certification: 'Certification',
  other: 'Other',
};
const longDate = (d: string) => formatDate(d, { month: 'short', day: 'numeric', year: 'numeric' });

type GoalForm = {
  title: string;
  description: string;
  category: GoalCategory;
  target_date: string;
  status: GoalStatus;
};
type MilestoneForm = { title: string; due_date: string; is_completed: boolean };
type TaskForm = {
  title: string;
  milestone_id: string;
  estimated_minutes: number;
  due_date: string;
  due_time: string;
  is_completed: boolean;
};

type TaskTarget = {
  goal: GoalDto;
  parentId: string | null;
  milestoneId: string | null;
  task: GoalTaskRow | null;
};

const blankGoal = (): GoalForm => ({
  title: '',
  description: '',
  category: 'skill',
  target_date: '',
  status: 'active',
});

export function GoalsManager({ goals, timezone }: { goals: GoalDto[]; timezone: string }) {
  const router = useRouter();
  const [creating, setCreating] = useCreateParam();
  const [editing, setEditing] = useState<GoalDto | null>(null);
  const [goalForm, setGoalForm] = useState<GoalForm>(blankGoal());
  const [msTarget, setMsTarget] = useState<{
    goal: GoalDto;
    milestone: GoalMilestoneRow | null;
  } | null>(null);
  const [msForm, setMsForm] = useState<MilestoneForm>({
    title: '',
    due_date: '',
    is_completed: false,
  });
  const [taskTarget, setTaskTarget] = useState<TaskTarget | null>(null);
  const [taskForm, setTaskForm] = useState<TaskForm>({
    title: '',
    milestone_id: '',
    estimated_minutes: 30,
    due_date: '',
    due_time: '23:59',
    is_completed: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const goalModalOpen = creating || editing !== null;
  const anyModal = goalModalOpen || msTarget !== null || taskTarget !== null;

  async function run(fn: () => Promise<unknown>, after?: () => void) {
    setPending(true);
    setError(null);
    try {
      await fn();
      after?.();
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  // ------------------------------------------------------------------ goals
  function openCreate() {
    setGoalForm(blankGoal());
    setError(null);
    setCreating(true);
  }
  function openEdit(g: GoalDto) {
    setGoalForm({
      title: g.title,
      description: g.description ?? '',
      category: g.category,
      target_date: g.target_date ?? '',
      status: g.status,
    });
    setError(null);
    setEditing(g);
  }
  function closeGoalModal() {
    if (creating) setCreating(false);
    setEditing(null);
  }
  const saveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      ...goalForm,
      description: goalForm.description || null,
      target_date: goalForm.target_date || null,
    };
    void run(
      () =>
        editing ? api(`/api/goals/${editing.id}`, 'PATCH', body) : api('/api/goals', 'POST', body),
      closeGoalModal,
    );
  };
  const deleteGoal = (g: GoalDto) => {
    if (!confirm(`Delete “${g.title}” with all milestones and tasks?`)) return;
    void run(() => api(`/api/goals/${g.id}`, 'DELETE'));
  };

  // ------------------------------------------------------------------ milestones
  function openMilestone(goal: GoalDto, milestone: GoalMilestoneRow | null) {
    setMsForm(
      milestone
        ? {
            title: milestone.title,
            due_date: milestone.due_date ?? '',
            is_completed: milestone.is_completed,
          }
        : { title: '', due_date: '', is_completed: false },
    );
    setError(null);
    setMsTarget({ goal, milestone });
  }
  const saveMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTarget) return;
    const body = { ...msForm, due_date: msForm.due_date || null };
    const { goal, milestone } = msTarget;
    void run(
      () =>
        milestone
          ? api(`/api/goal-milestones/${milestone.id}`, 'PATCH', body)
          : api(`/api/goals/${goal.id}/milestones`, 'POST', {
              ...body,
              order_index: goal.milestones.length,
            }),
      () => setMsTarget(null),
    );
  };
  const deleteMilestone = (m: GoalMilestoneRow) => {
    if (!confirm(`Delete milestone “${m.title}”? Its tasks stay in the goal.`)) return;
    void run(() => api(`/api/goal-milestones/${m.id}`, 'DELETE'));
  };

  // ------------------------------------------------------------------ tasks
  function openTask(target: TaskTarget) {
    const t = target.task;
    setTaskForm(
      t
        ? {
            title: t.title,
            milestone_id: t.milestone_id ?? '',
            estimated_minutes: t.estimated_minutes,
            due_date: t.due_at ? toLocalDate(t.due_at, timezone) : '',
            due_time: t.due_at ? toLocalTime(t.due_at, timezone) : '23:59',
            is_completed: t.is_completed,
          }
        : {
            title: '',
            milestone_id: target.milestoneId ?? '',
            estimated_minutes: 30,
            due_date: '',
            due_time: '23:59',
            is_completed: false,
          },
    );
    setError(null);
    setTaskTarget(target);
  }
  const saveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTarget) return;
    const { due_date, due_time, milestone_id, ...rest } = taskForm;
    const body = {
      ...rest,
      // Subtasks inherit their parent's milestone, so only top-level tasks set one.
      ...(taskTarget.parentId ? {} : { milestone_id: milestone_id || null }),
      due_at: due_date
        ? new Date(localToUtc(due_date, due_time || '23:59', timezone)).toISOString()
        : null,
    };
    const { goal, task, parentId } = taskTarget;
    void run(
      () =>
        task
          ? api(`/api/goal-tasks/${task.id}`, 'PATCH', body)
          : api(`/api/goals/${goal.id}/tasks`, 'POST', { ...body, parent_task_id: parentId }),
      () => setTaskTarget(null),
    );
  };
  const toggleTask = (t: GoalTaskRow) =>
    void run(() => api(`/api/goal-tasks/${t.id}`, 'PATCH', { is_completed: !t.is_completed }));
  const toggleMilestone = (m: GoalMilestoneRow) =>
    void run(() => api(`/api/goal-milestones/${m.id}`, 'PATCH', { is_completed: !m.is_completed }));
  const deleteTask = (t: GoalTaskRow) => {
    if (!confirm(`Delete task “${t.title}” and its subtasks?`)) return;
    void run(() => api(`/api/goal-tasks/${t.id}`, 'DELETE'));
  };

  function renderTasks(
    goal: GoalDto,
    tasks: GoalTaskRow[],
    parentId: string | null,
    milestoneId: string | null,
    depth: number,
  ): React.ReactNode {
    const items = tasks.filter((t) => t.parent_task_id === parentId);
    if (items.length === 0) return null;
    return (
      <ul className={depth ? 'ml-5 border-l border-slate-200 pl-3' : ''}>
        {items.map((t) => {
          const hasChildren = goal.tasks.some((c) => c.parent_task_id === t.id);
          return (
            <li key={t.id} className="py-1">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-1 py-1 hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <Checkbox
                    checked={t.is_completed}
                    onChange={() => toggleTask(t)}
                    disabled={pending}
                    label={
                      <span
                        className={
                          t.is_completed ? 'text-slate-600 line-through' : 'text-slate-900'
                        }
                      >
                        {t.title}
                      </span>
                    }
                  />
                  <p className="ml-6 text-xs text-slate-600">
                    {hasChildren ? 'Measured by subtasks' : formatMinutes(t.estimated_minutes)}
                    {t.due_at && ` · due ${formatDateTime(t.due_at, timezone)}`}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openTask({ goal, parentId: t.id, milestoneId, task: null })}
                    aria-label={`Add subtask to ${t.title}`}
                  >
                    + Sub
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      openTask({ goal, parentId: t.parent_task_id, milestoneId, task: t })
                    }
                    aria-label={`Edit ${t.title}`}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => deleteTask(t)}
                    aria-label={`Delete ${t.title}`}
                  >
                    Delete
                  </Button>
                </div>
              </div>
              {renderTasks(goal, tasks, t.id, milestoneId, depth + 1)}
            </li>
          );
        })}
      </ul>
    );
  }

  /** All tasks in a milestone's subtree (subtasks inherit their root's milestone). */
  function tasksUnder(goal: GoalDto, milestoneId: string | null): GoalTaskRow[] {
    const roots = goal.tasks.filter(
      (t) => t.parent_task_id === null && (t.milestone_id ?? null) === milestoneId,
    );
    const seen = new Set<string>();
    const stack = [...roots];
    while (stack.length) {
      const t = stack.pop()!;
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      stack.push(...goal.tasks.filter((c) => c.parent_task_id === t.id));
    }
    return goal.tasks.filter((t) => seen.has(t.id));
  }

  return (
    <>
      <PageHeader
        title="Personal Goals"
        description="Skills, projects and certifications, broken into milestones and tasks."
        actions={<Button onClick={openCreate}>Add goal</Button>}
      />
      {!anyModal && <ErrorBanner message={error} />}

      {goals.length === 0 ? (
        <EmptyState
          title="No goals yet"
          action={<Button onClick={openCreate}>Add your first goal</Button>}
        >
          For example “Learn React”, broken into milestones such as “Hooks” and “Build a project”.
        </EmptyState>
      ) : (
        <div className="grid gap-4">
          {goals.map((g) => {
            const p = g.progress;
            const unassigned = tasksUnder(g, null);
            return (
              <Card
                key={g.id}
                id={`goal-${g.id}`}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    {g.title}
                    <Badge tone="brand">{CATEGORY[g.category]}</Badge>
                    {g.status !== 'active' && <Badge>{g.status}</Badge>}
                  </span>
                }
                action={
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => openMilestone(g, null)}>
                      Add milestone
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(g)}
                      aria-label={`Edit ${g.title}`}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteGoal(g)}
                      aria-label={`Delete ${g.title}`}
                    >
                      Delete
                    </Button>
                  </div>
                }
              >
                {g.description && <p className="text-sm text-slate-700">{g.description}</p>}
                <div className="mt-2 space-y-1">
                  <div className="flex flex-wrap justify-between gap-2 text-sm">
                    <span className="text-slate-700">
                      {p.completedTasks} of {p.totalTasks} tasks · {p.milestonesCompleted}/
                      {p.milestonesTotal} milestones
                      {g.target_date && ` · target ${longDate(g.target_date)}`}
                    </span>
                    <span className="font-medium text-slate-900">{p.percent}%</span>
                  </div>
                  <ProgressBar
                    value={p.percent}
                    label={`${g.title} progress`}
                    tone={p.percent >= 100 ? 'emerald' : 'brand'}
                  />
                  {p.remainingMinutes > 0 && (
                    <p className="text-xs text-slate-600">
                      {formatMinutes(p.remainingMinutes)} of work estimated to go
                    </p>
                  )}
                </div>

                <div className="mt-4 grid gap-3">
                  {g.milestones.map((m) => {
                    const mp = p.milestones.find((x) => x.id === m.id);
                    return (
                      <div key={m.id} className="rounded-xl border border-slate-200 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                              {m.title}
                              {mp?.isCompleted && <Badge tone="emerald">Done</Badge>}
                            </h3>
                            <p className="text-xs text-slate-600">
                              {mp && mp.totalTasks > 0
                                ? `${mp.completedTasks}/${mp.totalTasks} tasks · ${mp.percent}%`
                                : 'No tasks'}
                              {m.due_date && ` · due ${longDate(m.due_date)}`}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {mp?.totalTasks === 0 && (
                              <Button size="sm" variant="ghost" onClick={() => toggleMilestone(m)}>
                                {m.is_completed ? 'Reopen' : 'Mark done'}
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                openTask({ goal: g, parentId: null, milestoneId: m.id, task: null })
                              }
                              aria-label={`Add task to ${m.title}`}
                            >
                              + Task
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openMilestone(g, m)}
                              aria-label={`Edit milestone ${m.title}`}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => deleteMilestone(m)}
                              aria-label={`Delete milestone ${m.title}`}
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                        {mp && mp.totalTasks > 0 && (
                          <div className="mt-2">
                            <ProgressBar
                              value={mp.percent}
                              label={`${m.title} progress`}
                              tone={mp.isCompleted ? 'emerald' : 'brand'}
                            />
                          </div>
                        )}
                        <div className="mt-2">
                          {renderTasks(g, tasksUnder(g, m.id), null, m.id, 0)}
                        </div>
                      </div>
                    );
                  })}

                  {(unassigned.length > 0 || g.milestones.length === 0) && (
                    <div className="rounded-xl border border-dashed border-slate-300 p-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {g.milestones.length ? 'Other tasks' : 'Tasks'}
                        </h3>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            openTask({ goal: g, parentId: null, milestoneId: null, task: null })
                          }
                        >
                          + Task
                        </Button>
                      </div>
                      {unassigned.length ? (
                        renderTasks(g, unassigned, null, null, 0)
                      ) : (
                        <p className="text-sm text-slate-600">No tasks yet.</p>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={goalModalOpen}
        onClose={closeGoalModal}
        title={editing ? 'Edit goal' : 'Add goal'}
      >
        <form onSubmit={saveGoal} className="grid gap-4">
          <ErrorBanner message={error} />
          <Input
            label="Goal"
            required
            maxLength={300}
            value={goalForm.title}
            onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
          />
          <Textarea
            label="Description"
            value={goalForm.description}
            onChange={(e) => setGoalForm({ ...goalForm, description: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Category"
              value={goalForm.category}
              onChange={(e) =>
                setGoalForm({ ...goalForm, category: e.target.value as GoalCategory })
              }
            >
              {Object.entries(CATEGORY).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <Input
              label="Target date (optional)"
              type="date"
              value={goalForm.target_date}
              onChange={(e) => setGoalForm({ ...goalForm, target_date: e.target.value })}
            />
          </div>
          {editing && (
            <Select
              label="Status"
              value={goalForm.status}
              onChange={(e) => setGoalForm({ ...goalForm, status: e.target.value as GoalStatus })}
            >
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </Select>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeGoalModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save goal'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={msTarget !== null}
        onClose={() => setMsTarget(null)}
        title={msTarget?.milestone ? 'Edit milestone' : 'Add milestone'}
      >
        <form onSubmit={saveMilestone} className="grid gap-4">
          <ErrorBanner message={error} />
          <Input
            label="Milestone"
            required
            maxLength={300}
            value={msForm.title}
            onChange={(e) => setMsForm({ ...msForm, title: e.target.value })}
          />
          <Input
            label="Due date (optional)"
            type="date"
            value={msForm.due_date}
            onChange={(e) => setMsForm({ ...msForm, due_date: e.target.value })}
          />
          <Checkbox
            label="Completed (used only when it has no tasks)"
            checked={msForm.is_completed}
            onChange={(e) => setMsForm({ ...msForm, is_completed: e.target.checked })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMsTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save milestone'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={taskTarget !== null}
        onClose={() => setTaskTarget(null)}
        title={taskTarget?.task ? 'Edit task' : taskTarget?.parentId ? 'Add subtask' : 'Add task'}
      >
        <form onSubmit={saveTask} className="grid gap-4">
          <ErrorBanner message={error} />
          <Input
            label="Task"
            required
            maxLength={300}
            value={taskForm.title}
            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
          />
          {taskTarget && !taskTarget.parentId && taskTarget.goal.milestones.length > 0 && (
            <Select
              label="Milestone"
              value={taskForm.milestone_id}
              onChange={(e) => setTaskForm({ ...taskForm, milestone_id: e.target.value })}
            >
              <option value="">None</option>
              {taskTarget.goal.milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </Select>
          )}
          <Input
            label="Estimated time (minutes)"
            type="number"
            min={0}
            max={10000}
            value={taskForm.estimated_minutes}
            onChange={(e) =>
              setTaskForm({ ...taskForm, estimated_minutes: Number(e.target.value) })
            }
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Due date (optional)"
              type="date"
              value={taskForm.due_date}
              onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
            />
            <Input
              label="Due time"
              type="time"
              value={taskForm.due_time}
              disabled={!taskForm.due_date}
              onChange={(e) => setTaskForm({ ...taskForm, due_time: e.target.value })}
            />
          </div>
          <Checkbox
            label="Completed"
            checked={taskForm.is_completed}
            onChange={(e) => setTaskForm({ ...taskForm, is_completed: e.target.checked })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTaskTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save task'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
