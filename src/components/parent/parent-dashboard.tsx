'use client';

// The parent dashboard: for each linked child, their lessons (the weekly day
// and time, the next lesson and the ones after), attendance and homework.
// Read-only. Lesson times show on the parent's own clock, with the mentor's
// time zone alongside when it's different.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiError, api } from '@/lib/api';
import { STATUS_DOT, STATUS_LABEL, STATUS_TONE, addDaysKey, clockRange, lessonDay, longDay, todayKey, yourTime } from '@/lib/calendar';
import { SITE } from '@/lib/site';
import { CalendarSync } from '../dashboard/calendar-sync';
import { DAY_NAMES, formatDate, formatRange, zoneLabel } from '@/lib/schedule';
import type { AttendanceCounts, Homework, ParentChild } from '@/lib/types';
import { DashboardHeading } from '../layout/dashboard-shell';
import { ReportConcernButton } from '../policies/report-concern';
import { Alert, Badge, Button, EmptyState, Spinner, cx } from '../ui';
import { useConfirm } from '../ui/confirm';
import { Field, Select, TextArea } from '../ui/fields';

const APPLICATION_WORDS: Record<string, string> = {
  draft: 'Started, not sent yet',
  submitted: 'Sent, waiting for review',
  under_review: 'Being reviewed',
  accepted: 'Accepted, finding a mentor',
  waitlisted: 'On the waitlist',
  rejected: 'Not accepted this time',
  withdrawn: 'Withdrawn',
};

export function ParentDashboard() {
  const [children, setChildren] = useState<ParentChild[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .get<{ data: ParentChild[] }>('/parent/children')
      .then((body) => {
        setError(null);
        setChildren(body.data);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'We couldn’t load your children’s lessons.'));
  }, []);

  useEffect(load, [load]);

  const dates = children?.flatMap((child) => child.importantDates) ?? [];
  const uniqueDates = dates.filter((item, index) => dates.findIndex((other) => other.id === item.id) === index);

  return (
    <>
      <DashboardHeading
        title="My children"
        description="Lesson times, attendance and homework for each child you follow. You can’t see their messages."
        actions={
          <Link href="/parent/link" className="rounded-lg border border-line-strong bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-paper">
            Add a child
          </Link>
        }
      />
      {error ? <Alert>{error}</Alert> : null}
      {!children && !error ? <Spinner /> : null}
      {children && !children.length ? (
        <EmptyState
          title="No children connected yet"
          description="Ask your child for an invite code from their Settings, or use the button on the consent page after giving consent."
          action={
            <Link href="/parent/link" className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white">
              Connect a child
            </Link>
          }
        />
      ) : null}

      {children?.length ? <ThisWeek kids={children} /> : null}

      <div className="flex flex-col gap-8">
        {children?.map((child) => (
          <ChildCard key={child.id} child={child} onUnlinked={load} />
        ))}
      </div>

      {uniqueDates.length ? (
        <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-navy/5">
          <h2 className="font-display text-xl font-bold text-navy">Coming up at Note by Note</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {uniqueDates.map((item) => (
              <li key={item.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-gold/15 px-3 py-2">
                <span className="font-semibold text-navy">{item.title}</span>
                <span className="text-ink-soft">
                  {formatDate(item.date)}
                  {item.endDate && item.endDate !== item.date ? ` to ${formatDate(item.endDate)}` : ''}
                  {item.time ? ` · ${item.time}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {children?.length ? (
        <div className="mt-8 flex flex-col gap-8">
          <LessonEmails />
          <CalendarSync intro="See your children’s lessons and important dates in Google Calendar, Outlook, Apple Calendar or Notion Calendar." />
          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-navy/5">
            <h2 className="font-display text-xl font-bold text-navy">Questions or concerns?</h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-soft">
              Write to the Note by Note team any time
              {SITE.contactEmail ? (
                <>
                  {' '}
                  at{' '}
                  <a href={`mailto:${SITE.contactEmail}`} className="font-semibold text-coral underline">
                    {SITE.contactEmail}
                  </a>
                </>
              ) : null}{' '}
              or through the{' '}
              <Link href="/contact" className="font-semibold text-coral underline">
                contact page
              </Link>
              , about lessons, scheduling or anything that worries you. If something about your child’s safety can’t wait,
              say so at the start of your message.
            </p>
          </section>
        </div>
      ) : null}
    </>
  );
}

/** "Email me when a lesson is off or back on": the same setting as students' and mentors' absence emails. */
function LessonEmails() {
  const [settings, setSettings] = useState<{ email: string; absenceEmails: boolean; emailEnabled: boolean } | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ data: { email: string; absenceEmails: boolean; emailEnabled: boolean } }>('/me/settings')
      .then((body) => setSettings(body.data))
      .catch(() => setSettings(null));
  }, []);

  if (!settings) return null;

  async function toggle(value: boolean) {
    const previous = settings;
    setSettings((current) => (current ? { ...current, absenceEmails: value } : current));
    setSaved(false);
    setError(null);
    try {
      await api.patch('/me/settings', { absenceEmails: value });
      setSaved(true);
    } catch (err) {
      setSettings(previous);
      setError(err instanceof ApiError ? err.message : 'That setting didn’t save.');
    }
  }

  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-navy/5">
      <h2 className="font-display text-xl font-bold text-navy">Lesson emails</h2>
      <label className="mt-3 flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={settings.absenceEmails}
          onChange={(event) => void toggle(event.target.checked)}
          className="mt-1 size-5 shrink-0 accent-navy"
        />
        <span className="text-sm text-ink">
          Email me at <strong>{settings.email}</strong> when one of my children’s lessons is off (they or their mentor can’t
          make it) or back on.
        </span>
      </label>
      {saved ? <p className="mt-2 text-sm text-ok">Saved.</p> : null}
      {error ? <div className="mt-2"><Alert>{error}</Alert></div> : null}
      {!settings.emailEnabled ? (
        <p className="mt-3 rounded-lg bg-warn-soft p-3 text-sm text-warn">
          The site isn’t sending emails yet. Your choice is saved and will apply once email is set up.
        </p>
      ) : null}
    </section>
  );
}

/** The week ahead across every child: lessons in the next 7 days, homework due in them, and anything overdue. */
function ThisWeek({ kids }: { kids: ParentChild[] }) {
  const today = todayKey();
  const weekEnd = addDaysKey(today, 7);
  const lessons = kids
    .flatMap((child) =>
      child.lessons.flatMap((lesson) =>
        lesson.upcoming
          .filter((item) => lessonDay(item) <= weekEnd)
          .map((item) => ({ ...item, child: child.firstName, instrument: lesson.instrument })),
      ),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const homework = kids.flatMap((child) =>
    child.lessons.flatMap((lesson) =>
      lesson.homework.filter((item) => item.status === 'assigned').map((item) => ({ ...item, child: child.firstName })),
    ),
  );
  const overdue = homework.filter((item) => item.dueDate && item.dueDate < today);
  const dueSoon = homework.filter((item) => item.dueDate && item.dueDate >= today && item.dueDate <= weekEnd);
  const several = kids.length > 1;

  return (
    <section className="mb-8 rounded-2xl bg-navy p-5 text-cream sm:p-6" aria-labelledby="this-week">
      <h2 id="this-week" className="font-display text-xl font-bold">
        This week
      </h2>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold tracking-widest text-cream/60 uppercase">Lessons</p>
          {lessons.length ? (
            <ul className="mt-1.5 flex flex-col gap-1 text-sm">
              {lessons.map((item) => (
                <li key={`${item.child}-${item.startsAt}`} className={cx(item.cancelledBy && 'text-cream/50 line-through')}>
                  <strong>{lessonDay(item) === today ? 'Today' : formatDate(lessonDay(item))}</strong>, {clockRange(item)} ·{' '}
                  {several ? `${item.child}, ` : ''}
                  {item.instrument}
                  {item.cancelledBy ? <span className="no-underline"> (off)</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-sm text-cream/75">No lessons in the next 7 days.</p>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold tracking-widest text-cream/60 uppercase">Homework</p>
          {overdue.length || dueSoon.length ? (
            <ul className="mt-1.5 flex flex-col gap-1 text-sm">
              {overdue.map((item) => (
                <li key={item.id}>
                  <span className="mr-1.5 rounded bg-gold px-1.5 py-0.5 text-xs font-semibold text-navy">Overdue</span>
                  {several ? `${item.child}: ` : ''}
                  {item.title}
                </li>
              ))}
              {dueSoon.map((item) => (
                <li key={item.id}>
                  <strong>Due {formatDate(item.dueDate!)}</strong> · {several ? `${item.child}: ` : ''}
                  {item.title}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-sm text-cream/75">Nothing due this week.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function ChildCard({ child, onUnlinked }: { child: ParentChild; onUnlinked: () => void }) {
  const confirm = useConfirm();
  const [error, setError] = useState<string | null>(null);

  async function unlink() {
    const yes = await confirm({
      title: `Stop following ${child.firstName}’s lessons?`,
      body: <p>You can connect again later with a new invite code.</p>,
      confirmLabel: 'Stop following',
      danger: true,
    });
    if (!yes) return;
    try {
      await api.delete(`/parent/children/${child.id}`);
      onUnlinked();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work.');
    }
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-navy/5 sm:p-7" aria-labelledby={`child-${child.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id={`child-${child.id}`} className="flex flex-wrap items-center gap-2 font-display text-2xl font-bold text-navy">
          {child.name}
          {child.isTest ? <Badge tone="accent">Test</Badge> : null}
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <ReportConcernButton kind="child" targetId={child.id} about={`${child.firstName}’s lessons`} />
          <button type="button" onClick={unlink} className="text-xs text-ink-soft underline underline-offset-2 hover:text-navy">
            Stop following
          </button>
        </div>
      </div>
      {error ? <div className="mt-3"><Alert>{error}</Alert></div> : null}

      {child.consent.state === 'needed' ? (
        <div className="mt-4 rounded-xl border border-warn/30 bg-warn-soft p-4 text-sm text-warn">
          <strong>Consent needed.</strong> Lessons start once a parent or guardian gives consent. Look for our email with
          the consent link, or ask {child.firstName} to send it from their dashboard.
        </div>
      ) : null}

      {!child.lessons.length ? (
        <div className="mt-4 rounded-xl bg-paper p-4 text-sm text-ink-soft">
          {child.waitingForMentor ? (
            <p>
              <strong className="text-navy">Waiting for a mentor.</strong> {child.firstName} has asked a mentor for lessons and is
              waiting for their answer.
            </p>
          ) : child.application ? (
            <p>
              <strong className="text-navy">Application:</strong> {APPLICATION_WORDS[child.application.status] ?? child.application.status}.
              Lessons show here once {child.firstName} is matched with a mentor.
            </p>
          ) : (
            <p>
              {child.firstName} hasn’t applied for lessons yet. They can apply from their own account on the{' '}
              <Link href="/apply" className="font-semibold text-coral underline">
                Apply
              </Link>{' '}
              page.
            </p>
          )}
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-6">
        {child.lessons.map((lesson) => (
          <LessonSummary key={lesson.id} lesson={lesson} childId={child.id} childName={child.firstName} onChange={onUnlinked} />
        ))}
      </div>
    </section>
  );
}

function LessonSummary({
  lesson,
  childId,
  childName,
  onChange,
}: {
  lesson: ParentChild['lessons'][number];
  childId: string;
  childName: string;
  onChange: () => void;
}) {
  const [next, ...later] = lesson.upcoming;
  const weekly = lesson.weekly;
  const local = weekly ? yourTime(weekly.day, weekly.start, weekly.durationMinutes, weekly.timeZone) : null;
  const today = todayKey();
  const open = lesson.homework.filter((item) => item.status === 'assigned');
  const done = lesson.homework.filter((item) => item.status === 'done');

  return (
    <div className="rounded-xl border border-line p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-navy">
          {lesson.instrument} with {lesson.mentorName ?? 'their mentor'}
        </h3>
        {lesson.mentorSlug ? (
          <Link href={`/find-a-mentor/${lesson.mentorSlug}`} className="text-sm font-semibold text-coral underline">
            About their mentor
          </Link>
        ) : null}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {/* When lessons are */}
        <div className="rounded-xl bg-sky/30 p-4">
          <p className="text-xs font-semibold tracking-widest text-navy/60 uppercase">Weekly lesson</p>
          {weekly ? (
            <>
              <p className="mt-1 font-display text-xl font-bold text-navy">{DAY_NAMES[weekly.day]}s</p>
              <p className="text-sm text-navy/80">
                {formatRange(weekly.start, weekly.durationMinutes)} · {zoneLabel(weekly.timeZone)}
              </p>
              {local ? <p className="text-sm text-navy/70">That’s {local} where you are.</p> : null}
            </>
          ) : (
            <p className="mt-1 text-sm text-navy/80">
              {lesson.timeBeingArranged ? `${childName} and their mentor are agreeing a time.` : 'No weekly time agreed yet.'}
            </p>
          )}
        </div>

        <div className="rounded-xl bg-paper p-4">
          <p className="text-xs font-semibold tracking-widest text-navy/60 uppercase">Next lesson</p>
          {next ? (
            <>
              <p className={cx('mt-1 font-semibold text-navy', next.cancelledBy && 'line-through decoration-coral')}>
                {lessonDay(next) === today ? 'Today' : longDay(lessonDay(next))}, {clockRange(next)}
              </p>
              {next.cancelledBy ? <p className="text-sm text-coral">{next.cancelledBy} can’t make this one.</p> : null}
              {later.length ? (
                <ul className="mt-2 flex flex-col gap-0.5 border-t border-line pt-2 text-sm text-ink-soft">
                  {later.map((item) => (
                    <li key={item.date} className="flex justify-between gap-3">
                      <span className={cx(item.cancelledBy && 'line-through')}>{formatDate(lessonDay(item))}</span>
                      <span>{item.cancelledBy ? `${item.cancelledBy} can’t make it` : clockRange(item)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <p className="mt-1 text-sm text-ink-soft">No lessons scheduled yet.</p>
          )}
        </div>
      </div>

      {lesson.weekly ? <CantMakeIt lesson={lesson} childId={childId} childName={childName} onChange={onChange} /> : null}

      {/* Homework */}
      <div className="mt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-semibold text-navy">Homework</h4>
          <span className="text-xs text-ink-soft">
            {open.length} to do{done.length ? ` · ${done.length} done recently` : ''}
            {lesson.homeworkLast30Days.due
              ? ` · ${lesson.homeworkLast30Days.onTime} of ${lesson.homeworkLast30Days.due} done on time in the last 30 days`
              : ''}
          </span>
        </div>
        {lesson.homework.length ? (
          <ul className="mt-2 flex flex-col gap-2">
            {[...open, ...done].map((item) => (
              <HomeworkRow key={item.id} item={item} today={today} />
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-ink-soft">No homework set yet.</p>
        )}
      </div>

      {lesson.notes.length ? <MentorNotes notes={lesson.notes} /> : null}

      {lesson.recent.length ? (
        <div className="mt-4">
          <h4 className="font-semibold text-navy">Recent lessons</h4>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {lesson.recent.map((item) => (
              <li key={item.date} className="flex items-center justify-between gap-3 text-ink-soft">
                <span className="flex items-center gap-2">
                  <span aria-hidden className={cx('size-2.5 rounded-full', STATUS_DOT[item.status ?? 'unmarked'])} />
                  {formatDate(lessonDay(item))}
                </span>
                <span className="text-navy">{item.status ? STATUS_LABEL[item.status] : 'Not marked yet'}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Attendance counts={lesson.attendance} />
    </div>
  );
}

function HomeworkRow({ item, today }: { item: Homework; today: string }) {
  const overdue = item.status === 'assigned' && item.dueDate !== null && item.dueDate < today;
  return (
    <li className={cx('rounded-lg px-3 py-2 text-sm', item.status === 'done' ? 'bg-ok-soft/60' : overdue ? 'bg-warn-soft' : 'bg-paper')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className={cx('font-medium text-navy', item.status === 'done' && 'text-ink-soft line-through')}>{item.title}</span>
        {item.status === 'done' ? (
          <Badge tone="ok">Done</Badge>
        ) : overdue ? (
          <Badge tone="warn">Overdue</Badge>
        ) : (
          <Badge>To do</Badge>
        )}
      </div>
      {item.details ? <p className="mt-0.5 text-xs whitespace-pre-line text-ink-soft">{item.details}</p> : null}
      {item.dueDate ? (
        <p className="mt-0.5 text-xs text-ink-faint">
          {item.status === 'done' && item.doneAt ? `Done ${formatDate(item.doneAt.slice(0, 10))} · ` : ''}Due {formatDate(item.dueDate)}
        </p>
      ) : null}
    </li>
  );
}

function Attendance({ counts }: { counts: AttendanceCounts }) {
  const parts = (['held', 'student_missed', 'mentor_missed', 'cancelled'] as const).filter((status) => counts[status] > 0);
  if (!parts.length && !counts.unmarked) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
      <span className="text-xs font-semibold text-ink-soft">Attendance, last 12 weeks:</span>
      {parts.map((status) => (
        <Badge key={status} tone={STATUS_TONE[status]}>
          {STATUS_LABEL[status]}: {counts[status]}
        </Badge>
      ))}
      {counts.unmarked ? <Badge>Not marked yet: {counts.unmarked}</Badge> : null}
    </div>
  );
}

/** "Ava can't make it": tell the mentor ahead of time, or take it back. */
function CantMakeIt({
  lesson,
  childId,
  childName,
  onChange,
}: {
  lesson: ParentChild['lessons'][number];
  childId: string;
  childName: string;
  onChange: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When the page loaded: lessons that have started can't be called off from here.
  const [now] = useState(() => Date.now());
  const choices = lesson.upcoming.filter((item) => !item.childCantMake && new Date(item.startsAt).getTime() > now);
  const mine = lesson.upcoming.filter((item) => item.myNoticeId);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setOpen(false);
      setDate('');
      setMessage('');
      onChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4">
      {mine.length ? (
        <ul className="mb-3 flex flex-col gap-2">
          {mine.map((item) => (
            <li key={item.date} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-coral/15 px-3 py-2 text-sm text-navy">
              <span>
                You told the mentor {childName} can’t make <strong>{formatDate(lessonDay(item))}</strong>.
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => api.post(`/parent/children/${childId}/absences/${item.myNoticeId}/withdraw`))}
                className="text-xs font-semibold text-navy underline"
              >
                {childName} can make it after all
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <div className="mb-3"><Alert>{error}</Alert></div> : null}

      {open ? (
        <form
          className="flex flex-col gap-3 rounded-xl border border-line p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (date) void run(() => api.post(`/parent/children/${childId}/absences`, { matchId: lesson.id, date, message }));
          }}
        >
          <p className="text-sm font-semibold text-navy">Let the mentor know {childName} can’t make a lesson</p>
          <Field label="Which lesson" required>
            {({ id }) => (
              <Select id={id} required value={date} onChange={(event) => setDate(event.target.value)}>
                <option value="">Choose a date…</option>
                {choices.map((item) => (
                  <option key={item.date} value={item.date}>
                    {formatDate(lessonDay(item))} · {clockRange(item)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Message for the mentor (optional)" help="For example, a family trip. You could suggest another time.">
            {({ id, describedBy }) => (
              <TextArea id={id} aria-describedby={describedBy} rows={2} maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} />
            )}
          </Field>
          <p className="text-xs text-ink-faint">The mentor and {childName} both get told. Other parents who follow {childName} see that the lesson is off.</p>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy || !date}>
              {busy ? 'Sending…' : 'Let the mentor know'}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : choices.length ? (
        <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-coral underline underline-offset-2">
          {childName} can’t make a lesson?
        </button>
      ) : null}
    </div>
  );
}

/** The mentor's notes and feedback that they shared with parents, newest first. */
function MentorNotes({ notes }: { notes: ParentChild['lessons'][number]['notes'] }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? notes : notes.slice(0, 2);
  return (
    <div className="mt-4">
      <h4 className="font-semibold text-navy">Mentor notes and feedback</h4>
      <ol className="mt-2 flex flex-col gap-2">
        {shown.map((note) => {
          const done = note.practice.filter((item) => item.done).length;
          return (
            <li key={note.id} className="rounded-lg bg-paper p-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-navy">{formatDate(note.date)}</p>
                {note.practice.length ? (
                  <p className={cx('text-xs font-semibold', done === note.practice.length ? 'text-ok' : 'text-ink-faint')}>
                    {done} of {note.practice.length} practised
                  </p>
                ) : null}
              </div>
              {note.summary ? <p className="mt-1 whitespace-pre-line text-ink">{note.summary}</p> : null}
              {note.feedback ? (
                <div className="mt-2 rounded-lg bg-gold/15 px-3 py-2">
                  <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">How it went</p>
                  <p className="whitespace-pre-line text-navy">{note.feedback}</p>
                </div>
              ) : null}
              {note.practice.length ? (
                <ul className="mt-2 flex flex-col gap-1">
                  {note.practice.map((item, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <span aria-hidden className={cx('mt-0.5', item.done ? 'text-ok' : 'text-ink-faint')}>
                        {item.done ? '✓' : '○'}
                      </span>
                      <span className={cx(item.done && 'text-ink-soft line-through')}>{item.text}</span>
                      <span className="sr-only">{item.done ? '(practised)' : '(not yet)'}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ol>
      {notes.length > 2 ? (
        <button type="button" onClick={() => setShowAll(!showAll)} className="mt-2 text-sm font-semibold text-navy underline underline-offset-2">
          {showAll ? 'Show fewer' : `Show all ${notes.length}`}
        </button>
      ) : null}
    </div>
  );
}
