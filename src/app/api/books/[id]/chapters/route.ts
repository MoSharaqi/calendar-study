import { json, parseJson, withAuth } from '@/server/http';
import { createChapter } from '@/server/services/books';
import { chapterCreateSchema } from '@/server/validation';

export const POST = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const input = await parseJson(request, chapterCreateSchema);
  return json(await createChapter(db, userId, params.id, input), 201);
});
