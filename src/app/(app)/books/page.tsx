import type { Metadata } from 'next';
import { BooksManager } from '@/components/goals/BooksManager';
import { requireUserOrRedirect } from '@/server/db/client';
import { listBooks } from '@/server/services/books';
import { getProfile } from '@/server/services/profile';

export const metadata: Metadata = { title: 'My Books' };

export default async function BooksPage() {
  const { db, userId } = await requireUserOrRedirect();
  const profile = await getProfile(db, userId);
  const books = await listBooks(db, userId, profile.timezone);
  return <BooksManager books={books} />;
}
