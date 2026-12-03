import 'server-only';

import { z } from 'zod';
import type { Db } from '../db/client';
import type { CourseRow, TopicRow } from '../db/types';
import { courseProgress, type CourseProgress } from '../engines/academic/progress';
import { badRequest } from '../http';
import type {
  courseCreateSchema,
  courseUpdateSchema,
  topicCreateSchema,
  topicUpdateSchema,
} from '../validation/goals';
import { one, rows } from './_db';

export interface CourseDto extends CourseRow {
  progress: CourseProgress;
}
export interface CourseDetailDto extends CourseDto {
  topics: TopicRow[];
}

export async function listCourses(db: Db, userId: string): Promise<CourseDto[]> {
  const [courses, topics] = await Promise.all([
    db.from('courses').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    db
      .from('topics')
      .select('id, course_id, parent_topic_id, estimated_minutes, workflow_status')
      .eq('user_id', userId),
  ]);
  const allTopics =
    rows<
      Pick<
        TopicRow,
        'id' | 'course_id' | 'parent_topic_id' | 'estimated_minutes' | 'workflow_status'
      >
    >(topics);
  return rows<CourseRow>(courses).map((c) => ({
    ...c,
    progress: courseProgress(allTopics.filter((t) => t.course_id === c.id)),
  }));
}

/** Every course with its full topic list (one query each, no N+1). */
export async function listCoursesWithTopics(db: Db, userId: string): Promise<CourseDetailDto[]> {
  const [courses, topics] = await Promise.all([
    db.from('courses').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    db
      .from('topics')
      .select('*')
      .eq('user_id', userId)
      .order('order_index', { ascending: true })
      .order('created_at', { ascending: true }),
  ]);
  const allTopics = rows<TopicRow>(topics);
  return rows<CourseRow>(courses).map((c) => {
    const own = allTopics.filter((t) => t.course_id === c.id);
    return { ...c, topics: own, progress: courseProgress(own) };
  });
}

export async function getCourse(db: Db, userId: string, id: string): Promise<CourseDetailDto> {
  const [course, topics] = await Promise.all([
    db.from('courses').select('*').eq('id', id).eq('user_id', userId).single(),
    db
      .from('topics')
      .select('*')
      .eq('course_id', id)
      .eq('user_id', userId)
      .order('order_index', { ascending: true })
      .order('created_at', { ascending: true }),
  ]);
  const row = one<CourseRow>(course, 'Course');
  const topicRows = rows<TopicRow>(topics);
  return { ...row, topics: topicRows, progress: courseProgress(topicRows) };
}

export async function createCourse(
  db: Db,
  userId: string,
  input: z.output<typeof courseCreateSchema>,
): Promise<CourseDto> {
  const row = one<CourseRow>(
    await db
      .from('courses')
      .insert({ ...input, user_id: userId })
      .select('*')
      .single(),
  );
  return { ...row, progress: courseProgress([]) };
}

export async function updateCourse(
  db: Db,
  userId: string,
  id: string,
  patch: z.output<typeof courseUpdateSchema>,
): Promise<CourseRow> {
  return one<CourseRow>(
    await db.from('courses').update(patch).eq('id', id).eq('user_id', userId).select('*').single(),
    'Course',
  );
}

export async function deleteCourse(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db.from('courses').delete().eq('id', id).eq('user_id', userId).select('id').single(),
    'Course',
  );
}

/** A subtopic's parent must be a topic of the same course (the FK only guarantees same user). */
async function assertParentInCourse(db: Db, userId: string, parentId: string, courseId: string) {
  const parent = one<Pick<TopicRow, 'course_id'>>(
    await db.from('topics').select('course_id').eq('id', parentId).eq('user_id', userId).single(),
    'Parent topic',
  );
  if (parent.course_id !== courseId) throw badRequest('Parent topic belongs to a different course');
}

export async function createTopic(
  db: Db,
  userId: string,
  courseId: string,
  input: z.output<typeof topicCreateSchema>,
): Promise<TopicRow> {
  // Ensure the course is visible to this user (404 otherwise).
  one(
    await db.from('courses').select('id').eq('id', courseId).eq('user_id', userId).single(),
    'Course',
  );
  if (input.parent_topic_id)
    await assertParentInCourse(db, userId, input.parent_topic_id, courseId);
  return one<TopicRow>(
    await db
      .from('topics')
      .insert({ ...input, course_id: courseId, user_id: userId, source: 'manual' })
      .select('*')
      .single(),
  );
}

export async function updateTopic(
  db: Db,
  userId: string,
  id: string,
  patch: z.output<typeof topicUpdateSchema>,
): Promise<TopicRow> {
  if (patch.parent_topic_id) {
    if (patch.parent_topic_id === id) throw badRequest('A topic cannot be its own parent');
    const current = one<Pick<TopicRow, 'course_id'>>(
      await db.from('topics').select('course_id').eq('id', id).eq('user_id', userId).single(),
      'Topic',
    );
    await assertParentInCourse(db, userId, patch.parent_topic_id, current.course_id);
    await assertNoCycle(db, userId, id, patch.parent_topic_id);
  }
  return one<TopicRow>(
    await db.from('topics').update(patch).eq('id', id).eq('user_id', userId).select('*').single(),
    'Topic',
  );
}

async function assertNoCycle(db: Db, userId: string, id: string, newParent: string) {
  const all = rows<Pick<TopicRow, 'id' | 'parent_topic_id'>>(
    await db.from('topics').select('id, parent_topic_id').eq('user_id', userId),
  );
  const parentOf = new Map(all.map((t) => [t.id, t.parent_topic_id]));
  for (let cur: string | null | undefined = newParent, hops = 0; cur && hops < 1000; hops++) {
    if (cur === id) throw badRequest('Moving this topic there would create a cycle');
    cur = parentOf.get(cur);
  }
}

export async function deleteTopic(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db.from('topics').delete().eq('id', id).eq('user_id', userId).select('id').single(),
    'Topic',
  );
}
