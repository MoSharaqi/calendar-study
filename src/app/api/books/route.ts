import { json, parseJson, withAuth } from '@/server/http';
import { createBook, listBooks } from '@/server/services/books';
import { getProfile } from '@/server/services/profile';
import { bookCreateSchema } from '@/server/validation';

export const GET = withAuth(async ({ db, userId }) => {
  const { timezone } = await getProfile(db, userId);
  return json(await listBooks(db, userId, timezone));
});

export const POST = withAuth(async ({ db, userId, request }) => {
  const input = await parseJson(request, bookCreateSchema);
  const { timezone } = await getProfile(db, userId);
  return json(await createBook(db, userId, input, timezone), 201);
});
