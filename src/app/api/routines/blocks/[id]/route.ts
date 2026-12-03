import { json, parseJson, withAuth } from '@/server/http';
import { deleteBlock, updateBlock } from '@/server/services/routines';
import { routineBlockUpdateSchema } from '@/server/validation';

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, routineBlockUpdateSchema);
  return json(await updateBlock(db, userId, params.id, patch));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteBlock(db, userId, params.id);
  return new Response(null, { status: 204 });
});
