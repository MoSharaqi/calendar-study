import { json, parseJson, withAuth } from '@/server/http';
import { deleteGoal, getGoal, updateGoal } from '@/server/services/goals';
import { goalUpdateSchema } from '@/server/validation';

export const GET = withAuth<{ id: string }>(async ({ db, userId, params }) =>
  json(await getGoal(db, userId, params.id)),
);

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, goalUpdateSchema);
  return json(await updateGoal(db, userId, params.id, patch));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteGoal(db, userId, params.id);
  return new Response(null, { status: 204 });
});
