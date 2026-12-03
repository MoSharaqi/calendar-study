import { json, parseJson, withAuth } from '@/server/http';
import { createTopic } from '@/server/services/courses';
import { topicCreateSchema } from '@/server/validation';

export const POST = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const input = await parseJson(request, topicCreateSchema);
  return json(await createTopic(db, userId, params.id, input), 201);
});
