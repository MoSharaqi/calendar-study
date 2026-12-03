import { json, parseQuery, withAuth } from '@/server/http';
import { getDashboard } from '@/server/services/dashboard';
import { dashboardQuerySchema } from '@/server/validation';

export const GET = withAuth(async ({ db, userId, request }) => {
  const { date } = parseQuery(request, dashboardQuerySchema);
  return json(await getDashboard(db, userId, date));
});
