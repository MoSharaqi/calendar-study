import 'server-only';

import type { Db } from '../db/client';
import type { BookRow, GoalRow, GoalTaskRow, TopicRow } from '../db/types';
import { rows } from './_db';

interface Node {
  id: string;
  title: string;
  parent: string | null;
}

/** Depth-first order with indentation depth; tolerant of broken/cyclic parent links. */
function flatten(nodes: Node[]): { id: string; title: string; depth: number }[] {
  const ids = new Set(nodes.map((n) => n.id));
  const out: { id: string; title: string; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (parent: string | null, depth: number) => {
    for (const n of nodes) {
      const p = n.parent && ids.has(n.parent) ? n.parent : null;
      if (p !== parent || seen.has(n.id)) continue;
      seen.add(n.id);
      out.push({ id: n.id, title: n.title, depth });
      walk(n.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

/** Active courses/books/goals with their topics/tasks, for linking study sessions. */
export async function listSessionTargets(db: Db, userId: string) {
  const [courses, topics, books, goals, tasks] = await Promise.all([
    db
      .from('courses')
      .select('id, name')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('name'),
    db
      .from('topics')
      .select('id, course_id, parent_topic_id, title, order_index')
      .eq('user_id', userId)
      .order('order_index'),
    db
      .from('books')
      .select('id, title')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('title'),
    db
      .from('goals')
      .select('id, title')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('title'),
    db
      .from('goal_tasks')
      .select('id, goal_id, parent_task_id, title, created_at')
      .eq('user_id', userId)
      .order('created_at'),
  ]);
  const ts = rows<Pick<TopicRow, 'id' | 'course_id' | 'parent_topic_id' | 'title'>>(topics);
  const gt = rows<Pick<GoalTaskRow, 'id' | 'goal_id' | 'parent_task_id' | 'title'>>(tasks);
  return {
    courses: rows<{ id: string; name: string }>(courses).map((c) => ({
      ...c,
      topics: flatten(
        ts
          .filter((t) => t.course_id === c.id)
          .map((t) => ({ id: t.id, title: t.title, parent: t.parent_topic_id })),
      ),
    })),
    books: rows<Pick<BookRow, 'id' | 'title'>>(books),
    goals: rows<Pick<GoalRow, 'id' | 'title'>>(goals).map((g) => ({
      ...g,
      tasks: flatten(
        gt
          .filter((t) => t.goal_id === g.id)
          .map((t) => ({ id: t.id, title: t.title, parent: t.parent_task_id })),
      ),
    })),
  };
}
