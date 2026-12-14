'use client';

// Removing a mentor from the program. Their lessons end, so it asks for their
// name to be typed first.

import { useId, useState, type FormEvent } from 'react';
import { ApiError, api } from '@/lib/api';
import type { MentorProfile } from '@/lib/types';
import { Alert, Button } from '../ui';
import { Modal, sameText } from '../ui/confirm';
import { TextInput } from '../ui/fields';

export function RemoveMentorDialog({
  mentor,
  onClose,
  onDone,
}: {
  mentor: MentorProfile;
  onClose: () => void;
  onDone: () => void;
}) {
  const nameId = useId();
  const reasonId = useId();
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [notify, setNotify] = useState(true);
  const [turnOffAccount, setTurnOffAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const students = mentor.students ?? [];
  const first = mentor.name.split(' ')[0];

  async function remove(event: FormEvent) {
    event.preventDefault();
    if (!sameText(typed, mentor.name)) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/staff/mentors/${mentor.id}/remove`, { reason, notify, turnOffAccount });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t work.');
      setBusy(false);
    }
  }

  return (
    <Modal title={`Remove ${mentor.name}?`} onClose={onClose} locked={busy} wide>
      <form onSubmit={remove} className="mt-3 flex flex-col gap-4 text-sm">
        <ul className="list-disc space-y-1 pl-5 text-ink-soft">
          <li>
            {students.length
              ? `Lessons end now for ${students.map((student) => student.name.replace(/\s*\(test\)$/, '')).join(', ')}. To keep someone learning, change their mentor first.`
              : 'They have no students right now.'}
          </li>
          {mentor.pendingRequests ? <li>Requests waiting for their answer are withdrawn.</li> : null}
          <li>Their page is hidden, and their account goes back to an ordinary one.</li>
          <li>Nothing is erased. You can bring {first} back later, but ended lessons don’t restart.</li>
        </ul>

        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={notify}
            onChange={(event) => setNotify(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-navy"
          />
          <span>
            <span className="font-medium text-ink">Email {first} and their students</span>
            <span className="block text-ink-soft">
              The emails never say why. Students’ parents’ accounts are emailed too.
            </span>
          </span>
        </label>
        {mentor.account ? (
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={turnOffAccount}
              onChange={(event) => setTurnOffAccount(event.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-navy"
            />
            <span>
              <span className="font-medium text-ink">Turn off their account too</span>
              <span className="block text-ink-soft">They can’t sign in at all. Use this for a safety concern.</span>
            </span>
          </label>
        ) : null}

        <div>
          <label htmlFor={reasonId} className="font-medium text-ink">
            Reason <span className="ml-1 text-xs font-normal text-ink-faint">Optional, kept for staff only</span>
          </label>
          <TextInput
            id={reasonId}
            className="mt-1.5"
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={nameId} className="text-ink">
            Type <strong>{mentor.name}</strong> to confirm
          </label>
          <TextInput
            id={nameId}
            className="mt-1.5"
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>

        {error ? <Alert>{error}</Alert> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={busy || !sameText(typed, mentor.name)}>
            {busy ? 'Removing…' : 'Remove mentor'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
