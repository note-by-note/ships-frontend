'use client';

// Homework for one pairing. The mentor sets it (title, details, a due date
// that starts as the next lesson), edits or removes it. The student ticks it
// off. The student's linked parents see whether it's done.

import { useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '@/lib/api';
import { todayKey } from '@/lib/calendar';
import { formatDate } from '@/lib/schedule';
import type { Homework, Pairing } from '@/lib/types';
import { Alert, Badge, Button, cx } from '../ui';
import { useConfirm } from '../ui/confirm';
import { Field, TextArea, TextInput } from '../ui/fields';

export function HomeworkPanel({ pairing }: { pairing: Pairing }) {
  const confirm = useConfirm();
  const mentor = pairing.side === 'mentor';
  const nextLesson = pairing.upcoming?.find((lesson) => !lesson.notices.length)?.date ?? '';
  const [items, setItems] = useState<Homework[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);

  const load = useCallback(() => {
    api
      .get<{ data: Homework[] }>(`/lessons/${pairing.id}/homework`)
      .then((body) => setItems(body.data))
      .catch(() => setError('We couldn’t load the homework.'));
  }, [pairing.id]);

  useEffect(load, [load]);

  async function remove(item: Homework) {
    const yes = await confirm({
      title: `Remove “${item.title}”?`,
      body: <p>Your student won’t see it any more.</p>,
      confirmLabel: 'Remove homework',
      danger: true,
    });
    if (yes) void run(() => api.delete(`/lessons/${pairing.id}/homework/${item.id}`));
  }

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      load();
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work.');
      return false;
    }
  }

  const today = todayKey();
  const open = (items ?? []).filter((item) => item.status === 'assigned');
  const done = (items ?? []).filter((item) => item.status === 'done');

  return (
    <section className="mt-6 border-t border-line pt-6" aria-labelledby={`homework-${pairing.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`homework-${pairing.id}`} className="font-display text-lg font-bold text-navy">
          Homework
        </h3>
        {mentor && !adding ? (
          <Button size="sm" onClick={() => setAdding(true)}>
            Assign homework
          </Button>
        ) : null}
      </div>
      {!mentor ? (
        <p className="mt-1 text-sm text-ink-soft">Tick each one off when you’ve done it. Your parents can see this if they follow your lessons.</p>
      ) : null}
      {error ? <div className="mt-3"><Alert>{error}</Alert></div> : null}

      {mentor && adding ? (
        <HomeworkForm
          initial={{ title: '', details: '', dueDate: nextLesson }}
          nextLesson={nextLesson}
          submitLabel="Assign"
          onCancel={() => setAdding(false)}
          onSubmit={async (values) => {
            if (await run(() => api.post(`/lessons/${pairing.id}/homework`, values))) setAdding(false);
          }}
        />
      ) : null}

      {items && !items.length && !adding ? (
        <p className="mt-3 text-sm text-ink-soft">
          {mentor ? 'Nothing assigned yet. Set something to practise before the next lesson.' : 'No homework right now.'}
        </p>
      ) : null}

      {open.length ? (
        <ul className="mt-3 flex flex-col gap-2">
          {open.map((item) =>
            mentor && editing === item.id ? (
              <li key={item.id}>
                <HomeworkForm
                  initial={{ title: item.title, details: item.details, dueDate: item.dueDate ?? '' }}
                  nextLesson={nextLesson}
                  submitLabel="Save"
                  onCancel={() => setEditing(null)}
                  onSubmit={async (values) => {
                    if (await run(() => api.patch(`/lessons/${pairing.id}/homework/${item.id}`, values))) setEditing(null);
                  }}
                />
              </li>
            ) : (
              <HomeworkItem
                key={item.id}
                item={item}
                today={today}
                mentor={mentor}
                onToggle={(doneNow) => run(() => api.patch(`/lessons/${pairing.id}/homework/${item.id}`, { done: doneNow }))}
                onEdit={() => setEditing(item.id)}
                onRemove={() => remove(item)}
              />
            ),
          )}
        </ul>
      ) : null}

      {done.length ? (
        <div className="mt-3">
          <button type="button" onClick={() => setShowDone((value) => !value)} className="text-sm font-semibold text-navy underline underline-offset-2">
            {showDone ? 'Hide' : 'Show'} done ({done.length})
          </button>
          {showDone ? (
            <ul className="mt-2 flex flex-col gap-2">
              {done.map((item) => (
                <HomeworkItem
                  key={item.id}
                  item={item}
                  today={today}
                  mentor={mentor}
                  onToggle={(doneNow) => run(() => api.patch(`/lessons/${pairing.id}/homework/${item.id}`, { done: doneNow }))}
                  onEdit={() => setEditing(item.id)}
                  onRemove={() => remove(item)}
                />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function HomeworkItem({
  item,
  today,
  mentor,
  onToggle,
  onEdit,
  onRemove,
}: {
  item: Homework;
  today: string;
  mentor: boolean;
  onToggle: (done: boolean) => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const isDone = item.status === 'done';
  const overdue = !isDone && item.dueDate !== null && item.dueDate < today;
  return (
    <li className={cx('flex items-start gap-3 rounded-xl p-3', isDone ? 'bg-ok-soft/60' : overdue ? 'bg-warn-soft' : 'bg-paper')}>
      <input
        type="checkbox"
        checked={isDone}
        onChange={(event) => onToggle(event.target.checked)}
        aria-label={`${item.title}: ${isDone ? 'done' : 'not done'}`}
        className="mt-1 size-5 shrink-0 accent-navy"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cx('font-medium text-navy', isDone && 'text-ink-soft line-through')}>{item.title}</span>
          {overdue ? <Badge tone="warn">Overdue</Badge> : null}
        </div>
        {item.details ? <p className="mt-0.5 text-sm whitespace-pre-line text-ink-soft">{item.details}</p> : null}
        <p className="mt-0.5 text-xs text-ink-faint">
          {item.dueDate ? `Due ${formatDate(item.dueDate)}` : 'No due date'}
          {isDone && item.doneAt ? ` · done ${formatDate(item.doneAt.slice(0, 10))}` : ''}
        </p>
      </div>
      {mentor ? (
        <div className="flex shrink-0 gap-2 text-xs">
          {!isDone ? (
            <button type="button" onClick={onEdit} className="font-semibold text-navy underline">
              Edit
            </button>
          ) : null}
          <button type="button" onClick={onRemove} className="font-semibold text-coral underline">
            Remove
          </button>
        </div>
      ) : null}
    </li>
  );
}

function HomeworkForm({
  initial,
  nextLesson,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: { title: string; details: string; dueDate: string };
  nextLesson: string;
  submitLabel: string;
  onSubmit: (values: { title: string; details: string; dueDate: string | null }) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [details, setDetails] = useState(initial.details);
  const [dueDate, setDueDate] = useState(initial.dueDate);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="mt-3 flex flex-col gap-3 rounded-xl border border-line p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        await onSubmit({ title, details, dueDate: dueDate || null });
        setBusy(false);
      }}
    >
      <Field label="What to do" required>
        {({ id }) => (
          <TextInput
            id={id}
            required
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Practise C and G major scales, 10 minutes a day"
          />
        )}
      </Field>
      <Field label="Details (optional)">
        {({ id }) => (
          <TextArea id={id} rows={2} maxLength={1000} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Tips, page numbers, a link to a video…" />
        )}
      </Field>
      <Field label="Due" help={nextLesson ? `The next lesson is ${formatDate(nextLesson)}.` : undefined}>
        {({ id, describedBy }) => (
          <div className="flex flex-wrap items-center gap-2">
            <TextInput
              id={id}
              type="date"
              aria-describedby={describedBy}
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="max-w-[12rem]"
            />
            {nextLesson && dueDate !== nextLesson ? (
              <button type="button" onClick={() => setDueDate(nextLesson)} className="text-sm font-semibold text-coral underline">
                Next lesson
              </button>
            ) : null}
            {dueDate ? (
              <button type="button" onClick={() => setDueDate('')} className="text-sm text-ink-soft underline">
                No due date
              </button>
            ) : null}
          </div>
        )}
      </Field>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy || !title.trim()}>
          {busy ? 'Saving…' : submitLabel}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
