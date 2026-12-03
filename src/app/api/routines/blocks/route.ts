import { json, parseJson, withAuth } from '@/server/http';
import { createBlock } from '@/server/services/routines';
import { routineBlockCreateSchema } from '@/server/validation';

export const POST = withAuth(async ({ db, userId, request }) => {
  const input = await parseJson(request, routineBlockCreateSchema);
  return json(await createBlock(db, userId, input), 201);
});
