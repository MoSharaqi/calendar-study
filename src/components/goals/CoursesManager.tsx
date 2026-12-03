'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Field';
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
import { formatDateTime, formatMinutes } from '@/lib/format';
import { localToUtc, toLocalDate, toLocalTime } from '@/lib/timezone';
import type { TopicRow, TopicWorkflowStatus } from '@/server/db/types';
import type { CourseDetailDto } from '@/server/services/courses';
import { useCreateParam } from './useCreateParam';

const STATUS_LABEL: Record<TopicWorkflowStatus, string> = {
  not_started: 'Not started',
  studying: 'Studying material',
  practice_in_progress: 'Practice in progress',
  practice_completed: 'Practice completed',
  confirmed: 'Completion confirmed',
};
const STATUS_TONE: Record<TopicWorkflowStatus, 'slate' | 'sky' | 'amber' | 'brand' | 'emerald'> = {
  not_started: 'slate',
  studying: 'sky',
  practice_in_progress: 'amber',
  practice_completed: 'brand',
  confirmed: 'emerald',
};

type CourseForm = {
  name: string;
  description: string;
  semester: string;
  instructor_name: string;
  status: 'active' | 'completed' | 'archived';
};
type TopicForm = {
  title: string;
  description: string;
  estimated_minutes: number;
  difficulty: number;
  workflow_status: TopicWorkflowStatus;
  due_date: string;
  due_time: string;
};

export function CoursesManager({
  courses,
  timezone,
  defaultSemester,
}: {
  courses: CourseDetailDto[];
  timezone: string;
  defaultSemester: string | null;
}) {
  const router = useRouter();
  const [creating, setCreating] = useCreateParam();
  const [editingCourse, setEditingCourse] = useState<CourseDetailDto | null>(null);
  const [courseForm, setCourseForm] = useState<CourseForm>({
    name: '',
    description: '',
    semester: defaultSemester ?? '',
    instructor_name: '',
    status: 'active',
  });
  const [topicTarget, setTopicTarget] = useState<{
    courseId: string;
    parentId: string | null;
    topic: TopicRow | null;
  } | null>(null);
  const [topicForm, setTopicForm] = useState<TopicForm>(blankTopic());
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const courseModalOpen = creating || editingCourse !== null;

  function blankTopic(): TopicForm {
    return {
      title: '',
      description: '',
      estimated_minutes: 60,
      difficulty: 3,
      workflow_status: 'not_started',
      due_date: '',
      due_time: '23:59',
    };
  }

  function openCreate() {
    setCourseForm({
      name: '',
      description: '',
      semester: defaultSemester ?? '',
      instructor_name: '',
      status: 'active',
    });
    setError(null);
    setCreating(true);
  }
  function openEditCourse(c: CourseDetailDto) {
    setCourseForm({
      name: c.name,
      description: c.description ?? '',
      semester: c.semester ?? '',
      instructor_name: c.instructor_name ?? '',
      status: c.status,
    });
    setError(null);
    setEditingCourse(c);
  }
  function closeCourseModal() {
    if (creating) setCreating(false);
    setEditingCourse(null);
  }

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

  const saveCourse = (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      ...courseForm,
      description: courseForm.description || null,
      semester: courseForm.semester || null,
      instructor_name: courseForm.instructor_name || null,
    };
    void run(
      () =>
        editingCourse
          ? api(`/api/courses/${editingCourse.id}`, 'PATCH', body)
          : api('/api/courses', 'POST', body),
      closeCourseModal,
    );
  };

  const deleteCourse = (c: CourseDetailDto) => {
    if (!confirm(`Delete “${c.name}” and all its topics?`)) return;
    void run(() => api(`/api/courses/${c.id}`, 'DELETE'));
  };

  function openTopic(courseId: string, parentId: string | null, topic: TopicRow | null) {
    setTopicForm(
      topic
        ? {
            title: topic.title,
            description: topic.description ?? '',
            estimated_minutes: topic.estimated_minutes,
            difficulty: topic.difficulty,
            workflow_status: topic.workflow_status,
            due_date: topic.due_at ? toLocalDate(topic.due_at, timezone) : '',
            due_time: topic.due_at ? toLocalTime(topic.due_at, timezone) : '23:59',
          }
        : blankTopic(),
    );
    setError(null);
    setTopicTarget({ courseId, parentId, topic });
  }

  const saveTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTarget) return;
    const { due_date, due_time, ...rest } = topicForm;
    const body = {
      ...rest,
      description: rest.description || null,
      due_at: due_date
        ? new Date(localToUtc(due_date, due_time || '23:59', timezone)).toISOString()
        : null,
    };
    void run(
      () =>
        topicTarget.topic
          ? api(`/api/topics/${topicTarget.topic.id}`, 'PATCH', body)
          : api(`/api/courses/${topicTarget.courseId}/topics`, 'POST', {
              ...body,
              parent_topic_id: topicTarget.parentId,
            }),
      () => setTopicTarget(null),
    );
  };

  const setStatus = (t: TopicRow, status: TopicWorkflowStatus) =>
    void run(() => api(`/api/topics/${t.id}`, 'PATCH', { workflow_status: status }));
  const deleteTopic = (t: TopicRow) => {
    if (!confirm(`Delete topic “${t.title}” and its subtopics?`)) return;
    void run(() => api(`/api/topics/${t.id}`, 'DELETE'));
  };

  function renderTree(
    course: CourseDetailDto,
    parentId: string | null,
    depth: number,
  ): React.ReactNode {
    const items = course.topics.filter((t) => t.parent_topic_id === parentId);
    if (items.length === 0) return null;
    return (
      <ul className={depth ? 'ml-4 border-l border-slate-200 pl-3 sm:ml-6' : ''}>
        {items.map((t) => (
          <li key={t.id} className="py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50">
              <div className="min-w-0 flex-1">
                <p
                  className={`font-medium ${t.workflow_status === 'confirmed' ? 'text-slate-600 line-through' : 'text-slate-900'}`}
                >
                  {t.title}
                </p>
                <p className="text-xs text-slate-600">
                  {formatMinutes(t.estimated_minutes)} · difficulty {t.difficulty}/5
                  {t.due_at && ` · due ${formatDateTime(t.due_at, timezone)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={STATUS_TONE[t.workflow_status]}>
                  {STATUS_LABEL[t.workflow_status]}
                </Badge>
                <label className="sr-only" htmlFor={`status-${t.id}`}>
                  Status of {t.title}
                </label>
                <select
                  id={`status-${t.id}`}
                  value={t.workflow_status}
                  onChange={(e) => setStatus(t, e.target.value as TopicWorkflowStatus)}
                  className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs"
                >
                  {Object.entries(STATUS_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openTopic(course.id, t.id, null)}
                  aria-label={`Add subtopic to ${t.title}`}
                >
                  + Sub
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openTopic(course.id, t.parent_topic_id, t)}
                  aria-label={`Edit ${t.title}`}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteTopic(t)}
                  aria-label={`Delete ${t.title}`}
                >
                  Delete
                </Button>
              </div>
            </div>
            {renderTree(course, t.id, depth + 1)}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <PageHeader
        title="My Courses"
        description="University courses and the topics you need to cover. Add topics manually, no syllabus needed."
        actions={<Button onClick={openCreate}>Add course</Button>}
      />
      {!courseModalOpen && !topicTarget && <ErrorBanner message={error} />}

      {courses.length === 0 ? (
        <EmptyState
          title="No courses yet"
          action={<Button onClick={openCreate}>Add your first course</Button>}
        >
          Add a course, then break it into topics with estimated study time.
        </EmptyState>
      ) : (
        <div className="grid gap-4">
          {courses.map((c) => (
            <Card
              key={c.id}
              id={`course-${c.id}`}
              title={
                <span className="flex flex-wrap items-center gap-2">
                  {c.name}
                  {c.status !== 'active' && <Badge>{c.status}</Badge>}
                </span>
              }
              action={
                <div className="flex gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => openTopic(c.id, null, null)}>
                    Add topic
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openEditCourse(c)}
                    aria-label={`Edit ${c.name}`}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => deleteCourse(c)}
                    aria-label={`Delete ${c.name}`}
                  >
                    Delete
                  </Button>
                </div>
              }
            >
              <p className="text-sm text-slate-600">
                {[c.semester, c.instructor_name && `Instructor: ${c.instructor_name}`]
                  .filter(Boolean)
                  .join(' · ') || 'No semester set'}
              </p>
              {c.description && <p className="mt-1 text-sm text-slate-700">{c.description}</p>}
              <div className="mt-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-700">
                    {c.progress.completedTopics} of {c.progress.totalTopics} topics completed ·{' '}
                    {c.progress.remainingTopics} remaining
                  </span>
                  <span className="font-medium text-slate-900">{c.progress.percent}%</span>
                </div>
                <ProgressBar value={c.progress.percent} label={`${c.name} progress`} />
                <p className="text-xs text-slate-600">
                  {formatMinutes(c.progress.remainingMinutes)} of study estimated to go
                </p>
              </div>
              <div className="mt-3">
                {c.topics.length ? (
                  renderTree(c, null, 0)
                ) : (
                  <p className="text-sm text-slate-600">No topics yet. Add the first one.</p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={courseModalOpen}
        onClose={closeCourseModal}
        title={editingCourse ? 'Edit course' : 'Add course'}
      >
        <form onSubmit={saveCourse} className="grid gap-4">
          <ErrorBanner message={error} />
          <Input
            label="Course name"
            required
            maxLength={200}
            value={courseForm.name}
            onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
          />
          <Textarea
            label="Description"
            value={courseForm.description}
            onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Semester"
              value={courseForm.semester}
              onChange={(e) => setCourseForm({ ...courseForm, semester: e.target.value })}
            />
            <Input
              label="Instructor (optional)"
              value={courseForm.instructor_name}
              onChange={(e) => setCourseForm({ ...courseForm, instructor_name: e.target.value })}
            />
          </div>
          {editingCourse && (
            <Select
              label="Status"
              value={courseForm.status}
              onChange={(e) =>
                setCourseForm({ ...courseForm, status: e.target.value as CourseForm['status'] })
              }
            >
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </Select>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeCourseModal}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save course'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={topicTarget !== null}
        onClose={() => setTopicTarget(null)}
        title={
          topicTarget?.topic ? 'Edit topic' : topicTarget?.parentId ? 'Add subtopic' : 'Add topic'
        }
      >
        <form onSubmit={saveTopic} className="grid gap-4">
          <ErrorBanner message={error} />
          <Input
            label="Title"
            required
            maxLength={300}
            value={topicForm.title}
            onChange={(e) => setTopicForm({ ...topicForm, title: e.target.value })}
          />
          <Textarea
            label="Notes"
            value={topicForm.description}
            onChange={(e) => setTopicForm({ ...topicForm, description: e.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Estimated study (minutes)"
              type="number"
              min={0}
              max={10000}
              value={topicForm.estimated_minutes}
              onChange={(e) =>
                setTopicForm({ ...topicForm, estimated_minutes: Number(e.target.value) })
              }
            />
            <Select
              label="Difficulty"
              value={topicForm.difficulty}
              onChange={(e) => setTopicForm({ ...topicForm, difficulty: Number(e.target.value) })}
            >
              {[1, 2, 3, 4, 5].map((d) => (
                <option key={d} value={d}>
                  {d} {d === 1 ? '(easy)' : d === 5 ? '(hard)' : ''}
                </option>
              ))}
            </Select>
          </div>
          <Select
            label="Status"
            value={topicForm.workflow_status}
            onChange={(e) =>
              setTopicForm({ ...topicForm, workflow_status: e.target.value as TopicWorkflowStatus })
            }
          >
            {Object.entries(STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Due date (optional)"
              type="date"
              value={topicForm.due_date}
              onChange={(e) => setTopicForm({ ...topicForm, due_date: e.target.value })}
            />
            <Input
              label="Due time"
              type="time"
              value={topicForm.due_time}
              disabled={!topicForm.due_date}
              onChange={(e) => setTopicForm({ ...topicForm, due_time: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTopicTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save topic'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
