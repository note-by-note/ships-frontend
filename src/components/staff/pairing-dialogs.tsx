'use client';

// Changing a student's mentor and ending their lessons, opened from the
// Matching page and from a mentor's page in the staff area. Both say plainly
// what stops and who is told before anything happens.

import { useEffect, useState } from 'react';
import { ApiError, api } from '@/lib/api';
import { DAY_NAMES, formatRange } from '@/lib/schedule';
import type { MatchedLesson, MentorSuggestion } from '@/lib/types';
import { PrivateGate } from '../layout/private-gate';
import { Alert, Badge, Button, Spinner } from '../ui';
import { Modal } from '../ui/confirm';
import { TextInput } from '../ui/fields';

export interface PairingSummary {
  pairingId: string;
  student: string;
  mentor: string;
  instrument: string;
}

const plain = (name: string) => name.replace(/\s*\(test\)$/, '');
const first = (name: string) => plain(name).split(' ')[0];

export function lessonText(lesson: MatchedLesson | null): string {
  return lesson ? `${DAY_NAMES[lesson.day]}s, ${formatRange(lesson.start, lesson.durationMinutes)}` : 'No weekly time yet';
}

function NotifyTick({ checked, onChange, who }: { checked: boolean; onChange: (on: boolean) => void; who: string }) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-navy"
      />
      <span>
        <span className="font-medium text-ink">Email {who}</span>
        <span className="block text-ink-soft">The email says the lessons have ended, never why.</span>
      </span>
    </label>
  );
}

function ReasonInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm font-medium text-ink">
      Reason <span className="ml-1 text-xs font-normal text-ink-faint">Optional, kept for staff only</span>
      <TextInput
        className="mt-1.5 font-normal"
        maxLength={500}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

interface DialogProps {
  pairing: PairingSummary;
  onClose: () => void;
  onDone: (message: string) => void;
}

interface FormProps extends DialogProps {
  saving: boolean;
  setSaving: (on: boolean) => void;
}

export function ChangeMentorDialog(props: DialogProps) {
  const [saving, setSaving] = useState(false);
  return (
    <Modal title={`Change ${first(props.pairing.student)}’s mentor`} onClose={props.onClose} locked={saving} wide>
      <div className="mt-3">
        <PrivateGate area="applications">
          <ChangeMentor {...props} saving={saving} setSaving={setSaving} />
        </PrivateGate>
      </div>
    </Modal>
  );
}

function ChangeMentor({ pairing, onClose, onDone, saving, setSaving }: FormProps) {
  const [options, setOptions] = useState<MentorSuggestion[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [confirmNow, setConfirmNow] = useState(false);
  const [notify, setNotify] = useState(true);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ data: MentorSuggestion[] }>(`/matching/pairings/${pairing.pairingId}/options`)
      .then((body) => setOptions(body.data))
      .catch((err: unknown) => {
        setOptions([]);
        setError(err instanceof ApiError ? err.message : 'We couldn’t load the mentors.');
      });
  }, [pairing.pairingId]);

  const student = first(pairing.student);
  const oldMentor = first(pairing.mentor);
  const next = options?.find((option) => option.mentorId === chosen);
  const nextName = next ? first(next.name) : 'the new mentor';

  async function change() {
    if (!next) return;
    setSaving(true);
    setError(null);
    try {
      await api.post(`/matching/pairings/${pairing.pairingId}/change`, {
        mentorId: next.mentorId,
        confirmNow,
        notify,
        reason,
      });
      onDone(
        confirmNow
          ? `${student}’s mentor is now ${nextName}. They can agree a lesson time.`
          : `${student}’s lessons with ${oldMentor} have ended, and ${nextName} has been asked to take over.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work.');
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-soft">
        {student} learns {pairing.instrument} with {plain(pairing.mentor)}. Choose who takes over.
      </p>
      {!options ? <Spinner label="Finding mentors" /> : null}
      {options && !options.length && !error ? (
        <p className="rounded-xl bg-paper p-4 text-sm text-ink-soft">
          No other mentor taking students teaches {pairing.instrument} right now. You can end the lessons instead, and
          match {student} later.
        </p>
      ) : null}
      {options?.length ? (
        <ul className="flex max-h-60 flex-col gap-2 overflow-y-auto">
          {options.map((option, index) => (
            <li key={option.mentorId}>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-sm has-checked:border-navy has-checked:bg-accent-soft">
                <input
                  type="radio"
                  name="new-mentor"
                  checked={chosen === option.mentorId}
                  onChange={() => setChosen(option.mentorId)}
                  className="mt-0.5 size-4 shrink-0 accent-navy"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-semibold text-navy">
                    {plain(option.name)}
                    {index === 0 ? <Badge tone="ok">Best fit</Badge> : null}
                  </span>
                  <span className="block text-xs text-ink-soft">{option.reasons.join(' · ')}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}

      {next ? (
        <>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={confirmNow}
              onChange={(event) => setConfirmNow(event.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-navy"
            />
            <span>
              <span className="font-medium text-ink">{nextName} has already agreed</span>
              <span className="block text-ink-soft">Match them now, without waiting for {nextName} to accept.</span>
            </span>
          </label>
          <NotifyTick
            checked={notify}
            onChange={setNotify}
            who={`${student}, their parents’ accounts and ${oldMentor}`}
          />
          <ReasonInput value={reason} onChange={setReason} />
          <div className="rounded-xl bg-warn-soft p-4 text-sm text-warn">
            <p className="font-semibold">When you change it</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              <li>Lessons with {oldMentor} end now and the weekly time is cancelled.</li>
              <li>
                {student} and {oldMentor} can’t message each other any more.
              </li>
              <li>
                {confirmNow
                  ? `${student} and ${nextName} agree a new lesson time.`
                  : `${student} has no mentor until ${nextName} accepts.`}
              </li>
            </ul>
          </div>
        </>
      ) : null}

      {error ? <Alert>{error}</Alert> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={change} disabled={saving || !next}>
          {saving ? 'Changing…' : next ? `Change to ${nextName}` : 'Choose a mentor'}
        </Button>
      </div>
    </div>
  );
}

export function EndLessonsDialog(props: DialogProps) {
  const [saving, setSaving] = useState(false);
  return (
    <Modal
      title={`End ${first(props.pairing.student)}’s lessons with ${first(props.pairing.mentor)}?`}
      onClose={props.onClose}
      locked={saving}
    >
      <div className="mt-3">
        <PrivateGate area="applications">
          <EndLessons {...props} saving={saving} setSaving={setSaving} />
        </PrivateGate>
      </div>
    </Modal>
  );
}

function EndLessons({ pairing, onClose, onDone, saving, setSaving }: FormProps) {
  const [notify, setNotify] = useState(true);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const student = first(pairing.student);
  const mentor = first(pairing.mentor);

  async function end() {
    setSaving(true);
    setError(null);
    try {
      await api.post(`/matching/pairings/${pairing.pairingId}/end`, { notify, reason });
      onDone(`${student}’s lessons with ${mentor} have ended.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work.');
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-soft">
        Their {pairing.instrument} lessons stop now, the weekly time is cancelled, and they can’t message each other any
        more. This can’t be undone, but you can match them again. If {student} has an accepted application, they go back
        to “Needs a mentor”.
      </p>
      <NotifyTick checked={notify} onChange={setNotify} who={`${student}, their parents’ accounts and ${mentor}`} />
      <ReasonInput value={reason} onChange={setReason} />
      {error ? <Alert>{error}</Alert> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="danger" onClick={end} disabled={saving}>
          {saving ? 'Ending…' : 'End lessons'}
        </Button>
      </div>
    </div>
  );
}
