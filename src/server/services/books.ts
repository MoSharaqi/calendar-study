import 'server-only';

import { z } from 'zod';
import { todayIn } from '@/lib/timezone';
import type { Db } from '../db/client';
import type { BookChapterRow, BookRow } from '../db/types';
import { bookProgress, type BookProgress } from '../engines/academic/progress';
import { badRequest } from '../http';
import type {
  bookCreateSchema,
  bookUpdateSchema,
  chapterCreateSchema,
  chapterUpdateSchema,
} from '../validation/goals';
import { one, rows } from './_db';

export interface BookDto extends BookRow {
  chapters: BookChapterRow[];
  progress: BookProgress;
}

function withProgress(
  book: BookRow,
  chapters: BookChapterRow[],
  tz: string,
  today?: string,
): BookDto {
  const own = chapters
    .filter((c) => c.book_id === book.id)
    .sort((a, b) => a.order_index - b.order_index || a.created_at.localeCompare(b.created_at));
  return { ...book, chapters: own, progress: bookProgress(book, own, today ?? todayIn(tz), tz) };
}

export async function listBooks(
  db: Db,
  userId: string,
  tz: string,
  today?: string,
): Promise<BookDto[]> {
  const [books, chapters] = await Promise.all([
    db.from('books').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    db.from('book_chapters').select('*').eq('user_id', userId),
  ]);
  const ch = rows<BookChapterRow>(chapters);
  return rows<BookRow>(books).map((b) => withProgress(b, ch, tz, today));
}

export async function getBook(db: Db, userId: string, id: string, tz: string): Promise<BookDto> {
  const [book, chapters] = await Promise.all([
    db.from('books').select('*').eq('id', id).eq('user_id', userId).single(),
    db.from('book_chapters').select('*').eq('book_id', id).eq('user_id', userId),
  ]);
  return withProgress(one<BookRow>(book, 'Book'), rows<BookChapterRow>(chapters), tz);
}

export async function createBook(
  db: Db,
  userId: string,
  input: z.output<typeof bookCreateSchema>,
  tz: string,
): Promise<BookDto> {
  const { chapters = [], ...fields } = input;
  const book = one<BookRow>(
    await db
      .from('books')
      .insert({ ...fields, user_id: userId })
      .select('*')
      .single(),
  );
  if (chapters.length > 0) {
    const res = await db.from('book_chapters').insert(
      chapters.map((c, i) => ({
        ...c,
        order_index: c.order_index ?? i,
        completed_at: c.is_completed ? new Date().toISOString() : null,
        book_id: book.id,
        user_id: userId,
      })),
    );
    if (res.error) {
      // Keep the operation atomic from the caller's point of view.
      await db.from('books').delete().eq('id', book.id).eq('user_id', userId);
      throw badRequest('Invalid chapters', res.error.message);
    }
  }
  return getBook(db, userId, book.id, tz);
}

export async function updateBook(
  db: Db,
  userId: string,
  id: string,
  patch: z.output<typeof bookUpdateSchema>,
  tz: string,
): Promise<BookDto> {
  one(
    await db.from('books').update(patch).eq('id', id).eq('user_id', userId).select('id').single(),
    'Book',
  );
  return getBook(db, userId, id, tz);
}

export async function deleteBook(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db.from('books').delete().eq('id', id).eq('user_id', userId).select('id').single(),
    'Book',
  );
}

export async function createChapter(
  db: Db,
  userId: string,
  bookId: string,
  input: z.output<typeof chapterCreateSchema>,
): Promise<BookChapterRow> {
  one(await db.from('books').select('id').eq('id', bookId).eq('user_id', userId).single(), 'Book');
  return one<BookChapterRow>(
    await db
      .from('book_chapters')
      .insert({
        ...input,
        completed_at: input.is_completed ? new Date().toISOString() : null,
        book_id: bookId,
        user_id: userId,
      })
      .select('*')
      .single(),
  );
}

export async function updateChapter(
  db: Db,
  userId: string,
  id: string,
  patch: z.output<typeof chapterUpdateSchema>,
): Promise<BookChapterRow> {
  const next: Record<string, unknown> = { ...patch };
  if (patch.is_completed !== undefined)
    next.completed_at = patch.is_completed ? new Date().toISOString() : null;
  return one<BookChapterRow>(
    await db
      .from('book_chapters')
      .update(next)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single(),
    'Chapter',
  );
}

export async function deleteChapter(db: Db, userId: string, id: string): Promise<void> {
  one(
    await db
      .from('book_chapters')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .single(),
    'Chapter',
  );
}
