import { json, parseJson, parseQuery, withAuth } from '@/server/http';
import { createEvent, getCalendar } from '@/server/services/calendar';
import { calendarEventCreateSchema, rangeQuery } from '@/server/validation';

/** Expanded event occurrences, routine occurrences, free slots and deadlines for a range. */
export const GET = withAuth(async ({ db, userId, request }) => {
  const { from, to } = parseQuery(request, rangeQuery);
  return json(await getCalendar(db, userId, { start: Date.parse(from), end: Date.parse(to) }));
});

export const POST = withAuth(async ({ db, userId, request }) => {
  const input = await parseJson(request, calendarEventCreateSchema);
  return json(await createEvent(db, userId, input), 201);
});
