import { json, parseJson, withAuth } from '@/server/http';
import { getProfile, updateProfile } from '@/server/services/profile';
import { profileUpdateSchema } from '@/server/validation';

export const GET = withAuth(async ({ db, userId, email }) => {
  return json({ ...(await getProfile(db, userId)), email });
});

export const PATCH = withAuth(async ({ db, userId, email, request }) => {
  const patch = await parseJson(request, profileUpdateSchema);
  return json({ ...(await updateProfile(db, userId, patch)), email });
});
