import { json, parseJson, withAuth } from '@/server/http';
import { deleteSession, updateSession } from '@/server/services/calendar';
import { studySessionUpdateSchema } from '@/server/validation';

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, studySessionUpdateSchema);
  return json(await updateSession(db, userId, params.id, patch));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteSession(db, userId, params.id);
  return new Response(null, { status: 204 });
});
