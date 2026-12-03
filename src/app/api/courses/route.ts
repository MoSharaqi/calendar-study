import { json, parseJson, withAuth } from '@/server/http';
import { createCourse, listCourses } from '@/server/services/courses';
import { courseCreateSchema } from '@/server/validation';

export const GET = withAuth(async ({ db, userId }) => json(await listCourses(db, userId)));

export const POST = withAuth(async ({ db, userId, request }) => {
  const input = await parseJson(request, courseCreateSchema);
  return json(await createCourse(db, userId, input), 201);
});
