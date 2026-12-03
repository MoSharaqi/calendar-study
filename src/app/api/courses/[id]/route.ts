import { json, parseJson, withAuth } from '@/server/http';
import { deleteCourse, getCourse, updateCourse } from '@/server/services/courses';
import { courseUpdateSchema } from '@/server/validation';

export const GET = withAuth<{ id: string }>(async ({ db, userId, params }) =>
  json(await getCourse(db, userId, params.id)),
);

export const PATCH = withAuth<{ id: string }>(async ({ db, userId, request, params }) => {
  const patch = await parseJson(request, courseUpdateSchema);
  await updateCourse(db, userId, params.id, patch);
  return json(await getCourse(db, userId, params.id));
});

export const DELETE = withAuth<{ id: string }>(async ({ db, userId, params }) => {
  await deleteCourse(db, userId, params.id);
  return new Response(null, { status: 204 });
});
