import { json, parseQuery, withAuth } from '@/server/http';
import { loadAvailability, serializeAvailability } from '@/server/services/availability';
import { availabilityQuerySchema } from '@/server/validation';

export const GET = withAuth(async ({ db, userId, request }) => {
  const { from, to } = parseQuery(request, availabilityQuerySchema);
  const range = { start: Date.parse(from), end: Date.parse(to) };
  const { profile, result } = await loadAvailability(db, userId, range);
  return json(serializeAvailability(profile.timezone, result));
});
