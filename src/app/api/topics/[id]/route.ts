import { json, parseJson, withAuth } from '@/server/http';
import { deleteTopic, updateTopic } from '@/server/services/courses';
import { topicUpdateSchema } from '@/server/validation';

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, topicUpdateSchema);
  return json(await updateTopic(db, userId, params.id, patch));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteTopic(db, userId, params.id);
  return new Response(null, { status: 204 });
});
