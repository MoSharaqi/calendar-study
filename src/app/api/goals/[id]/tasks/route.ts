import { json, parseJson, withAuth } from '@/server/http';
import { createGoalTask } from '@/server/services/goals';
import { goalTaskCreateSchema } from '@/server/validation';

export const POST = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const input = await parseJson(request, goalTaskCreateSchema);
  return json(await createGoalTask(db, userId, params.id, input), 201);
});
