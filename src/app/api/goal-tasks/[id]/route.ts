import { json, parseJson, withAuth } from '@/server/http';
import { deleteGoalTask, updateGoalTask } from '@/server/services/goals';
import { goalTaskUpdateSchema } from '@/server/validation';

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, goalTaskUpdateSchema);
  return json(await updateGoalTask(db, userId, params.id, patch));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteGoalTask(db, userId, params.id);
  return new Response(null, { status: 204 });
});
