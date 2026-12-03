import { json, parseJson, withAuth } from '@/server/http';
import { deleteBook, getBook, updateBook } from '@/server/services/books';
import { getProfile } from '@/server/services/profile';
import { bookUpdateSchema } from '@/server/validation';

export const GET = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  const { timezone } = await getProfile(db, userId);
  return json(await getBook(db, userId, params.id, timezone));
});

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, bookUpdateSchema);
  const { timezone } = await getProfile(db, userId);
  return json(await updateBook(db, userId, params.id, patch, timezone));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteBook(db, userId, params.id);
  return new Response(null, { status: 204 });
});
