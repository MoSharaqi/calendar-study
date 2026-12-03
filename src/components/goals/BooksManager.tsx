'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  PageHeader,
  ProgressBar,
} from '@/components/ui/misc';
import { api, errorMessage } from '@/lib/api-client';
import { formatDate, formatMinutes } from '@/lib/format';
import type { BookChapterRow, GoalStatus } from '@/server/db/types';
import type { ReadingPace } from '@/server/engines/academic/progress';
import type { BookDto } from '@/server/services/books';
import { useCreateParam } from './useCreateParam';

const PACE: Record<
  ReadingPace,
  { label: string; tone: 'slate' | 'emerald' | 'amber' | 'rose' | 'sky' | 'brand' }
> = {
  completed: { label: 'Finished', tone: 'emerald' },
  no_target: { label: 'No target date', tone: 'slate' },
  on_track: { label: 'On track', tone: 'sky' },
  behind: { label: 'Behind pace', tone: 'amber' },
  due_today: { label: 'Due today', tone: 'amber' },
  overdue: { label: 'Target passed', tone: 'rose' },
};

type BookForm = {
  title: string;
  author: string;
  total_pages: number;
  completed_pages: number;
  estimated_reading_minutes: string;
  target_completion_date: string;
  status: GoalStatus;
};
type ChapterForm = { title: string; page_start: string; page_end: string; is_completed: boolean };

const blankBook = (): BookForm => ({
  title: '',
  author: '',
  total_pages: 0,
  completed_pages: 0,
  estimated_reading_minutes: '',
  target_completion_date: '',
  status: 'active',
});
const blankChapter = (): ChapterForm => ({
  title: '',
  page_start: '',
  page_end: '',
  is_completed: false,
});
const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s));

export function BooksManager({ books }: { books: BookDto[] }) {
  const router = useRouter();
  const [creating, setCreating] = useCreateParam();
  const [editing, setEditing] = useState<BookDto | null>(null);
  const [bookForm, setBookForm] = useState<BookForm>(blankBook());
  const [chapterTarget, setChapterTarget] = useState<{
    book: BookDto;
    chapter: BookChapterRow | null;
  } | null>(null);
  const [chapterForm, setChapterForm] = useState<ChapterForm>(blankChapter());
  const [logPages, setLogPages] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const bookModalOpen = creating || editing !== null;

  async function run(fn: () => Promise<unknown>, after?: () => void) {
    setPending(true);
    setError(null);
    try {
      await fn();
      after?.();
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  function openCreate() {
    setBookForm(blankBook());
    setError(null);
    setCreating(true);
  }
  function openEdit(b: BookDto) {
    setBookForm({
      title: b.title,
      author: b.author ?? '',
      total_pages: b.total_pages,
      completed_pages: b.completed_pages,
      estimated_reading_minutes: b.estimated_reading_minutes?.toString() ?? '',
      target_completion_date: b.target_completion_date ?? '',
      status: b.status,
    });
    setError(null);
    setEditing(b);
  }
  function closeBookModal() {
    if (creating) setCreating(false);
    setEditing(null);
  }

  const saveBook = (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      ...bookForm,
      author: bookForm.author || null,
      estimated_reading_minutes: numOrNull(bookForm.estimated_reading_minutes),
      target_completion_date: bookForm.target_completion_date || null,
      ...(editing ? {} : { status: undefined }),
    };
    void run(
      () =>
        editing ? api(`/api/books/${editing.id}`, 'PATCH', body) : api('/api/books', 'POST', body),
      closeBookModal,
    );
  };

  const deleteBook = (b: BookDto) => {
    if (!confirm(`Delete “${b.title}” and its chapters?`)) return;
    void run(() => api(`/api/books/${b.id}`, 'DELETE'));
  };

  const saveProgress = (b: BookDto) => {
    const raw = logPages[b.id];
    if (raw === undefined || raw.trim() === '') return;
    const value = Math.max(0, Math.min(b.total_pages, Number(raw)));
    void run(
      () =>
        api(`/api/books/${b.id}`, 'PATCH', {
          completed_pages: value,
          ...(value >= b.total_pages && b.total_pages > 0 ? { status: 'completed' } : {}),
        }),
      () => setLogPages((s) => ({ ...s, [b.id]: '' })),
    );
  };

  function openChapter(book: BookDto, chapter: BookChapterRow | null) {
    setChapterForm(
      chapter
        ? {
            title: chapter.title,
            page_start: chapter.page_start?.toString() ?? '',
            page_end: chapter.page_end?.toString() ?? '',
            is_completed: chapter.is_completed,
          }
        : blankChapter(),
    );
    setError(null);
    setChapterTarget({ book, chapter });
  }

  const saveChapter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapterTarget) return;
    const body = {
      title: chapterForm.title,
      page_start: numOrNull(chapterForm.page_start),
      page_end: numOrNull(chapterForm.page_end),
      is_completed: chapterForm.is_completed,
    };
    const { book, chapter } = chapterTarget;
    void run(
      () =>
        chapter
          ? api(`/api/book-chapters/${chapter.id}`, 'PATCH', body)
          : api(`/api/books/${book.id}/chapters`, 'POST', {
              ...body,
              order_index: book.chapters.length,
            }),
      () => setChapterTarget(null),
    );
  };

  const toggleChapter = (c: BookChapterRow) =>
    void run(() => api(`/api/book-chapters/${c.id}`, 'PATCH', { is_completed: !c.is_completed }));
  const deleteChapter = (c: BookChapterRow) => {
    if (!confirm(`Delete chapter “${c.title}”?`)) return;
    void run(() => api(`/api/book-chapters/${c.id}`, 'DELETE'));
  };

  return (
    <>
      <PageHeader
        title="My Books"
        description="Books you're reading, with a daily target so you finish on time."
        actions={<Button onClick={openCreate}>Add book</Button>}
      />
      {!bookModalOpen && !chapterTarget && <ErrorBanner message={error} />}

      {books.length === 0 ? (
        <EmptyState
          title="No books yet"
          action={<Button onClick={openCreate}>Add your first book</Button>}
        >
          Add a book with its page count and a target date to get a daily reading goal.
        </EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {books.map((b) => {
            const p = b.progress;
            const pace = PACE[p.pace];
            const tone =
              p.pace === 'overdue'
                ? 'rose'
                : p.pace === 'behind' || p.pace === 'due_today'
                  ? 'amber'
                  : p.pace === 'completed'
                    ? 'emerald'
                    : 'brand';
            return (
              <Card
                key={b.id}
                id={`book-${b.id}`}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    {b.title}
                    {b.status !== 'active' && <Badge>{b.status}</Badge>}
                  </span>
                }
                action={
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(b)}
                      aria-label={`Edit ${b.title}`}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteBook(b)}
                      aria-label={`Delete ${b.title}`}
                    >
                      Delete
                    </Button>
                  </div>
                }
              >
                <p className="text-sm text-slate-600">
                  {[
                    b.author,
                    b.target_completion_date &&
                      `Target: ${formatDate(b.target_completion_date, { month: 'short', day: 'numeric', year: 'numeric' })}`,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'No target date'}
                </p>

                <div className="mt-3 space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-700">
                      {p.completedUnits} of {p.totalUnits} {p.unit} read
                    </span>
                    <span className="font-medium text-slate-900">{p.percent}%</span>
                  </div>
                  <ProgressBar
                    value={p.percent}
                    label={`${b.title} reading progress`}
                    tone={tone}
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                  <Badge tone={pace.tone}>{pace.label}</Badge>
                  {p.dailyTarget != null && p.pace !== 'completed' ? (
                    <span className="text-slate-800">
                      Read{' '}
                      <strong>
                        {p.dailyTarget} {p.unit}
                      </strong>{' '}
                      today
                      {p.dailyTargetMinutes != null &&
                        ` (≈ ${formatMinutes(p.dailyTargetMinutes)})`}
                      {p.daysLeft != null &&
                        p.daysLeft > 0 &&
                        ` · ${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'} left`}
                    </span>
                  ) : p.pace === 'no_target' ? (
                    <span className="text-slate-700">
                      Set a target date to get a daily goal. {formatMinutes(p.remainingMinutes)}{' '}
                      left.
                    </span>
                  ) : null}
                </div>

                {b.status === 'active' && p.unit === 'pages' && (
                  <form
                    className="mt-3 flex items-end gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveProgress(b);
                    }}
                  >
                    <div className="w-40">
                      <Input
                        label="I'm now on page"
                        type="number"
                        min={0}
                        max={b.total_pages}
                        placeholder={String(b.completed_pages)}
                        value={logPages[b.id] ?? ''}
                        onChange={(e) => setLogPages((s) => ({ ...s, [b.id]: e.target.value }))}
                      />
                    </div>
                    <Button type="submit" variant="secondary" disabled={pending || !logPages[b.id]}>
                      Update
                    </Button>
                  </form>
                )}

                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Chapters{' '}
                      {p.chaptersTotal > 0 && (
                        <span className="font-normal text-slate-600">
                          ({p.chaptersCompleted}/{p.chaptersTotal})
                        </span>
                      )}
                    </h3>
                    <Button size="sm" variant="ghost" onClick={() => openChapter(b, null)}>
                      + Chapter
                    </Button>
                  </div>
                  {b.chapters.length === 0 ? (
                    <p className="text-sm text-slate-600">No chapters. They’re optional.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {b.chapters.map((c) => (
                        <li
                          key={c.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                        >
                          <Checkbox
                            checked={c.is_completed}
                            onChange={() => toggleChapter(c)}
                            disabled={pending}
                            label={
                              <span className={c.is_completed ? 'text-slate-600 line-through' : ''}>
                                {c.title}
                                {c.page_start != null && (
                                  <span className="ml-1 text-xs text-slate-600">
                                    p. {c.page_start}
                                    {c.page_end != null && `–${c.page_end}`}
                                  </span>
                                )}
                              </span>
                            }
                          />
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openChapter(b, c)}
                              aria-label={`Edit chapter ${c.title}`}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => deleteChapter(c)}
                              aria-label={`Delete chapter ${c.title}`}
                            >
                              Delete
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={bookModalOpen}
        onClose={closeBookModal}
        title={editing ? 'Edit book' : 'Add book'}
      >
        <form onSubmit={saveBook} className="grid gap-4">
          <ErrorBanner message={error} />
          <Input
            label="Title"
            required
            maxLength={300}
            value={bookForm.title}
            onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
          />
          <Input
            label="Author (optional)"
            maxLength={200}
            value={bookForm.author}
            onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Total pages"
              type="number"
              min={0}
              max={100000}
              required
              hint="Use 0 if you'll track by chapter."
              value={bookForm.total_pages}
              onChange={(e) => setBookForm({ ...bookForm, total_pages: Number(e.target.value) })}
            />
            <Input
              label="Pages already read"
              type="number"
              min={0}
              max={bookForm.total_pages || undefined}
              value={bookForm.completed_pages}
              onChange={(e) =>
                setBookForm({ ...bookForm, completed_pages: Number(e.target.value) })
              }
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Target finish date"
              type="date"
              value={bookForm.target_completion_date}
              onChange={(e) => setBookForm({ ...bookForm, target_completion_date: e.target.value })}
            />
            <Input
              label="Estimated reading time (min)"
              type="number"
              min={0}
              hint="Optional; defaults to 2 min/page."
              value={bookForm.estimated_reading_minutes}
              onChange={(e) =>
                setBookForm({ ...bookForm, estimated_reading_minutes: e.target.value })
              }
            />
          </div>
          {editing && (
            <Select
              label="Status"
              value={bookForm.status}
              onChange={(e) => setBookForm({ ...bookForm, status: e.target.value as GoalStatus })}
            >
              <option value="active">Reading</option>
              <option value="completed">Finished</option>
              <option value="archived">Archived</option>
            </Select>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeBookModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save book'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={chapterTarget !== null}
        onClose={() => setChapterTarget(null)}
        title={chapterTarget?.chapter ? 'Edit chapter' : 'Add chapter'}
      >
        <form onSubmit={saveChapter} className="grid gap-4">
          <ErrorBanner message={error} />
          <Input
            label="Chapter title"
            required
            maxLength={300}
            value={chapterForm.title}
            onChange={(e) => setChapterForm({ ...chapterForm, title: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First page"
              type="number"
              min={1}
              value={chapterForm.page_start}
              onChange={(e) => setChapterForm({ ...chapterForm, page_start: e.target.value })}
            />
            <Input
              label="Last page"
              type="number"
              min={1}
              value={chapterForm.page_end}
              onChange={(e) => setChapterForm({ ...chapterForm, page_end: e.target.value })}
            />
          </div>
          <Checkbox
            label="Already read"
            checked={chapterForm.is_completed}
            onChange={(e) => setChapterForm({ ...chapterForm, is_completed: e.target.checked })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setChapterTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save chapter'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
