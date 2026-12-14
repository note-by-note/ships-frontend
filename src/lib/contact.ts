// Sending the contact and partner forms.
//
// Each message goes to two places: Formspree, which emails the team, and our
// own API, which shows it in the staff area. Formspree comes first, so people
// aren't kept waiting if the API is asleep; the API's copy follows in the
// background. If Formspree is down or over its monthly limit, the API's copy
// is enough for the message to have arrived.

import { ApiError, api } from './api';
import { SITE } from './site';

interface ContactCopy {
  kind: 'contact' | 'partner';
  name: string;
  email: string;
  topic?: string;
  message: string;
  partner?: { kind: string; organization: string; role: string; place: string; ways: string[] };
  /** What the hidden anti-spam field held: empty for people. */
  trap: string;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function newKey(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Save the staff area's copy, trying again if the API is waking up. The key stops a retry being saved twice. */
async function saveCopy(copy: ContactCopy): Promise<boolean> {
  const body = { ...copy, sendKey: newKey() };
  for (const delay of [0, 3000, 15_000]) {
    if (delay) await wait(delay);
    try {
      await api.post('/contact', body, { anonymous: true, keepalive: true });
      return true;
    } catch (err) {
      // Refused, rather than unreachable: asking again won't change the answer.
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) return false;
    }
  }
  return false;
}

/** Send a message. Throws, with words to show, if it didn't reach the team either way. */
export async function sendContact(formspree: Record<string, unknown>, copy: ContactCopy): Promise<void> {
  let response: Response | null = null;
  try {
    response = await fetch(`https://formspree.io/f/${SITE.formspreeFormId}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      // Formspree's own spam trap is called _gotcha.
      body: JSON.stringify({ ...formspree, _gotcha: copy.trap }),
    });
  } catch {
    /* unreachable: try the other way below */
  }

  if (response?.ok) {
    void saveCopy(copy);
    return;
  }

  // Formspree is unreachable, broken or over its limit.
  const formspreeDown = !response || response.status >= 500 || response.status === 429 || response.status === 402;
  if (formspreeDown && (await saveCopy(copy))) return;

  const body = (await response?.json().catch(() => null)) as { errors?: { message: string }[] } | null | undefined;
  throw new Error(body?.errors?.map((entry) => entry.message).join(' ') || 'That didn’t send.');
}
