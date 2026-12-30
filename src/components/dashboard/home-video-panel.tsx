'use client';

// Admins only, in the staff area under Website: the video at the top of the
// home page. Paste a YouTube link to change it, or remove it to bring the
// drawings back.

import { useEffect, useState, type FormEvent } from 'react';
import { Panel } from '@/components/layout/dashboard-shell';
import { Alert, Button, Spinner } from '@/components/ui';
import { useConfirm } from '@/components/ui/confirm';
import { Field, TextInput } from '@/components/ui/fields';
import { ApiError, api } from '@/lib/api';
import type { HomeVideoSettings } from '@/lib/types';

const youtubeLink = (settings: HomeVideoSettings) =>
  settings.video ? `https://www.youtube.com/shorts/${settings.video.youtubeId}` : '';

export function HomeVideoPanel() {
  const confirm = useConfirm();
  const [settings, setSettings] = useState<HomeVideoSettings | null>(null);
  const [open, setOpen] = useState(false);
  const [youtube, setYoutube] = useState('');
  const [instagram, setInstagram] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ data: HomeVideoSettings }>('/site/home-video')
      .then((body) => setSettings(body.data))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'We couldn’t load the video.'));
  }, []);

  function edit() {
    if (!settings) return;
    setYoutube(youtubeLink(settings));
    setInstagram(settings.video?.instagramUrl ?? '');
    setError(null);
    setNotice(null);
    setOpen(true);
  }

  function cancel() {
    setError(null);
    setOpen(false);
  }

  async function send(youtubeUrl: string, instagramUrl: string, done: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body = await api.put<{ data: HomeVideoSettings }>('/site/home-video', { youtubeUrl, instagramUrl });
      setSettings(body.data);
      setOpen(false);
      setNotice(done);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That didn’t save.');
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const yes = await confirm({
      title: 'Change the home page video?',
      body: (
        <p>
          Everyone who opens the website will see it. Make sure the people in the video are okay with that, and their
          parents if they’re under 18.
        </p>
      ),
      confirmLabel: 'Change video',
    });
    if (yes) await send(youtube, instagram, 'Saved. The home page changes within a minute or two.');
  }

  async function remove() {
    const yes = await confirm({
      title: 'Take the video off the home page?',
      body: <p>The home page goes back to its drawings. The video stays on YouTube.</p>,
      confirmLabel: 'Remove video',
      danger: true,
    });
    if (yes) await send('', '', 'Removed. The home page changes within a minute or two.');
  }

  return (
    <Panel
      title="Home page video"
      action={
        settings && !open ? (
          <Button size="sm" variant="secondary" onClick={edit}>
            {settings.video ? 'Change' : 'Add a video'}
          </Button>
        ) : null
      }
    >
      {!settings && !error ? <Spinner /> : null}
      {settings && !open ? (
        <div className="text-sm">
          {settings.video ? (
            <a
              href={youtubeLink(settings)}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-navy underline underline-offset-2 [overflow-wrap:anywhere]"
            >
              {settings.video.title}
            </a>
          ) : (
            <p className="text-ink-soft">No video. The home page shows its drawings.</p>
          )}
          {settings.changedAt ? (
            <p className="mt-1 text-xs text-ink-faint">
              Last changed {new Date(settings.changedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })} by{' '}
              {settings.changedByName}.
            </p>
          ) : null}
        </div>
      ) : null}
      {open ? (
        <form onSubmit={save} className="flex flex-col gap-5">
          <Field
            label="YouTube link"
            required
            help="Upright videos (Shorts) fit best. The video has to be Public or Unlisted, not Private."
          >
            {({ id, describedBy }) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                required
                inputMode="url"
                placeholder="https://youtube.com/shorts/…"
                value={youtube}
                onChange={(event) => setYoutube(event.target.value)}
              />
            )}
          </Field>
          <Field
            label="Same video on Instagram"
            help="Adds a “Watch on Instagram” link under the video."
          >
            {({ id, describedBy }) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                inputMode="url"
                placeholder="https://www.instagram.com/reel/…"
                value={instagram}
                onChange={(event) => setInstagram(event.target.value)}
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || !youtube.trim()}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={cancel}>
              Cancel
            </Button>
            {settings?.video ? (
              <Button type="button" variant="danger" disabled={busy} onClick={remove}>
                Remove video
              </Button>
            ) : null}
          </div>
        </form>
      ) : null}
      {error ? (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      {notice ? (
        <p role="status" className="mt-3 text-sm text-ok">
          {notice}
        </p>
      ) : null}
    </Panel>
  );
}
