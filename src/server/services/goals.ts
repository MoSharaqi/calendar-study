import 'server-only';

import { z } from 'zod';
import type { Db } from '../db/client';
import type { GoalMilestoneRow, GoalRow, GoalTaskRow } from '../db/types';
import { goalProgress, type GoalProgress } from '../engines/academic/progress';
import { badRequest } from '../http';
import type {
  goalCreateSchema,
  goalTaskCreateSchema,
  goalTaskUpdateSchema,
  goalUpdateSchema,
  milestoneCreateSchema,
  milestoneUpdateSchema,
} from '../validation/goals';
import { one, rows } from './_db';

export interface GoalDto extends GoalRow {
  milestones: GoalMilestoneRow[];
  tasks: GoalTaskRow[];
  progress: GoalProgress;
}

function assemble(goal: GoalRow, milestones: GoalMilestoneRow[], tasks: GoalTaskRow[]): GoalDto {
  const ms = milestones
    .filter((m) => m.goal_id === goal.id)
    .sort((a, b) => a.order_index - b.order_index || a.created_at.localeCompare(b.created_at));
  const ts = tasks
    .filter((t) => t.goal_id === goal.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  return { ...goal, milestones: ms, tasks: ts, progress: goalProgress(ms, ts, goal.status) };
}

export async function listGoals(db: Db, userId: string): Promise<GoalDto[]> {
  const [goals, milestones, tasks] = await Promise.all([
    db.from('goals').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    db.from('goal_milestones').select('*').eq('user_id', userId),
    db.from('goal_tasks').select('*').eq('user_id', userId),
  ]);
  const ms = rows<GoalMilestoneRow>(milestones);
  const ts = rows<GoalTaskRow>(tasks);
  return rows<GoalRow>(goals).map((g) => assemble(g, ms, ts));
}

export async function getGoal(db: Db, userId: string, id: string): Promise<GoalDto> {
  const [goal, milestones, tasks] = await Promise.all([
    db.from('goals').select('*').eq('id', id).eq('user_id', userId).single(),
    db.from('goal_milestones').select('*').eq('goal_id', id).eq('user_id', userId),
    db.from('goal_tasks').select('*').eq('goal_id', id).eq('user_id', userId),
  ]);
  return assemble(one<GoalRow>(goal, 'Goal'), rows(milestones), rows(tasks));
}

export async function createGoal(
  db: Db,
  userId: string,
  input: z.output<typeof goalCreateSchema>,
): Promise<GoalDto> {
  const { milestones = [], ...fields } = input;
  const goal = one<GoalRow>(
    await db
      .from('goals')
      .insert({ ...fields, user_id: userId })
      .select('*')
      .single(),
  );
  try {
    for (const [i, m] of milestones.entries()) {
      const { tasks = [], ...mFields } = m;
      const milestone = one<GoalMilestoneRow>(
        await db
          .from('goal_milestones')
          .insert({
            ...mFields,
            order_index: mFields.order_index ?? i,
            goal_id: goal.id,
            user_id: userId,
          })
          .select('*')
          .single(),
      );
      if (tasks.length > 0) {
        const res = await db.from('goal_tasks').insert(
          tasks.map((t) => ({
            ...t,
            completed_at: t.is_completed ? new Date().toISOString() : null,
            goal_id: goal.id,
            milestone_id: milestone.id,
            user_id: userId,
          })),
        );
        if (res.error) throw badRequest('Invalid tasks', res.error.message);
      }
    }
  } catch (err) {
    await db.from('goals').delete().eq('id', goal.id).eq('user_id', userId);
    throw err;
  }
  return getGoal(db, userId, goal.id);
}

export async function updateGoal(
  db: Db,
  userId: string,
  id: string,
  patch: z.output<typeof goalUpdateSchema>,
): Promise<GoalDto> {
  one(
    await db.from('goals').update(patch).eq('id', id).eq('user_id', userId).select('id').single(),
    'Goal',
  );
  return getGoal(db, userId, id);
}

export async function deleteGoal(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db.from('goals').delete().eq('id', id).eq('user_id', userId).select('id').single(),
    'Goal',
  );
}

async function assertGoal(db: Db, userId: string, goalId: string) {
  one(await db.from('goals').select('id').eq('id', goalId).eq('user_id', userId).single(), 'Goal');
}

export async function createMilestone(
  db: Db,
  userId: string,
  goalId: string,
  input: z.output<typeof milestoneCreateSchema>,
): Promise<GoalMilestoneRow> {
  await assertGoal(db, userId, goalId);
  return one<GoalMilestoneRow>(
    await db
      .from('goal_milestones')
      .insert({ ...input, goal_id: goalId, user_id: userId })
      .select('*')
      .single(),
  );
}

export async function updateMilestone(
  db: Db,
  userId: string,
  id: string,
  patch: z.output<typeof milestoneUpdateSchema>,
): Promise<GoalMilestoneRow> {
  return one<GoalMilestoneRow>(
    await db
      .from('goal_milestones')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single(),
    'Milestone',
  );
}

export async function deleteMilestone(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db
      .from('goal_milestones')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .single(),
    'Milestone',
  );
}

export async function createGoalTask(
  db: Db,
  userId: string,
  goalId: string,
  input: z.output<typeof goalTaskCreateSchema>,
): Promise<GoalTaskRow> {
  await assertGoal(db, userId, goalId);
  // Composite FKs (milestone_id, goal_id) / (parent_task_id, goal_id) reject cross-goal links.
  return one<GoalTaskRow>(
    await db
      .from('goal_tasks')
      .insert({
        ...input,
        completed_at: input.is_completed ? new Date().toISOString() : null,
        goal_id: goalId,
        user_id: userId,
      })
      .select('*')
      .single(),
  );
}

export async function updateGoalTask(
  db: Db,
  userId: string,
  id: string,
  patch: z.output<typeof goalTaskUpdateSchema>,
): Promise<GoalTaskRow> {
  if (patch.parent_task_id === id) throw badRequest('A task cannot be its own parent');
  const next: Record<string, unknown> = { ...patch };
  if (patch.is_completed !== undefined)
    next.completed_at = patch.is_completed ? new Date().toISOString() : null;
  return one<GoalTaskRow>(
    await db
      .from('goal_tasks')
      .update(next)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single(),
    'Task',
  );
}

export async function deleteGoalTask(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db.from('goal_tasks').delete().eq('id', id).eq('user_id', userId).select('id').single(),
    'Task',
  );
}
