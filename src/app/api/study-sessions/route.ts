import { json, parseJson, parseQuery, withAuth } from '@/server/http';
import { createSession, listSessions } from '@/server/services/calendar';
import { rangeQuery, studySessionCreateSchema } from '@/server/validation';

export const GET = withAuth(async ({ db, userId, request }) => {
  const { from, to } = parseQuery(request, rangeQuery);
  return json(await listSessions(db, userId, { start: Date.parse(from), end: Date.parse(to) }));
});

/** Returns `{ session, conflicts }`; conflicts never block a manual session but are always reported. */
export const POST = withAuth(async ({ db, userId, request }) => {
  const input = await parseJson(request, studySessionCreateSchema);
  return json(await createSession(db, userId, input), 201);
});
