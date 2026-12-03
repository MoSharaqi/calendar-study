import { json, parseJson, withAuth } from '@/server/http';
import { deleteMilestone, updateMilestone } from '@/server/services/goals';
import { milestoneUpdateSchema } from '@/server/validation';

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, milestoneUpdateSchema);
  return json(await updateMilestone(db, userId, params.id, patch));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteMilestone(db, userId, params.id);
  return new Response(null, { status: 204 });
});
