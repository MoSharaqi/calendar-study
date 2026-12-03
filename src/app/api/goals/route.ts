import { json, parseJson, withAuth } from '@/server/http';
import { createGoal, listGoals } from '@/server/services/goals';
import { goalCreateSchema } from '@/server/validation';

export const GET = withAuth(async ({ db, userId }) => json(await listGoals(db, userId)));

export const POST = withAuth(async ({ db, userId, request }) => {
  const input = await parseJson(request, goalCreateSchema);
  return json(await createGoal(db, userId, input), 201);
});
