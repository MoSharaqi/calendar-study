import { json, parseJson, withAuth } from '@/server/http';
import { deleteChapter, updateChapter } from '@/server/services/books';
import { chapterUpdateSchema } from '@/server/validation';

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, chapterUpdateSchema);
  return json(await updateChapter(db, userId, params.id, patch));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteChapter(db, userId, params.id);
  return new Response(null, { status: 204 });
});
