import { json, parseJson, withAuth } from '@/server/http';
import { createMilestone } from '@/server/services/goals';
import { milestoneCreateSchema } from '@/server/validation';

export const POST = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const input = await parseJson(request, milestoneCreateSchema);
  return json(await createMilestone(db, userId, params.id, input), 201);
});
