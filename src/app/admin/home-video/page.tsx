'use client';

// Admins only: the video at the top of the home page. Paste a YouTube link to
// change it, or remove it to bring the drawings back.

import { useEffect, useState, type FormEvent } from 'react';
import { RequirePermission } from '@/components/layout/admin-guard';
import { DashboardHeading, Panel } from '@/components/layout/dashboard-shell';
import { YouTubeVideo } from '@/components/public/youtube-video';
import { Alert, Button, Spinner } from '@/components/ui';
import { useConfirm } from '@/components/ui/confirm';
import { Field, TextInput } from '@/components/ui/fields';
import { ApiError, api } from '@/lib/api';
import type { HomeVideoSettings } from '@/lib/types';

const youtubeLink = (settings: HomeVideoSettings) =>
  settings.video ? `https://www.youtube.com/shorts/${settings.video.youtubeId}` : '';

export default function HomeVideoPage() {
  const [settings, setSettings] = useState<HomeVideoSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ data: HomeVideoSettings }>('/site/home-video')
      .then((body) => setSettings(body.data))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'We couldn’t load the video.'));
  }, []);

  return (
    <RequirePermission anyOf={['homeVideo.manage']}>
      <DashboardHeading title="Home page video" description="The video that plays when someone opens the website." />
      {error ? <Alert>{error}</Alert> : null}
      {!settings && !error ? <Spinner /> : null}
      {settings ? <Editor settings={settings} onSaved={setSettings} /> : null}
    </RequirePermission>
  );
}

function Editor({ settings, onSaved }: { settings: HomeVideoSettings; onSaved: (next: HomeVideoSettings) => void }) {
  const confirm = useConfirm();
  const [youtube, setYoutube] = useState(youtubeLink(settings));
  const [instagram, setInstagram] = useState(settings.video?.instagramUrl ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function send(youtubeUrl: string, instagramUrl: string, done: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body = await api.put<{ data: HomeVideoSettings }>('/site/home-video', { youtubeUrl, instagramUrl });
      onSaved(body.data);
      setYoutube(youtubeLink(body.data));
      setInstagram(body.data.video?.instagramUrl ?? '');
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
    <div className="grid max-w-4xl items-start gap-6 lg:grid-cols-[1fr_260px]">
      <Panel title="Change the video">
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
          {error ? <Alert>{error}</Alert> : null}
          {notice ? (
            <p role="status" className="text-sm text-ok">
              {notice}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || !youtube.trim()}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
            {settings.video ? (
              <Button variant="danger" disabled={busy} onClick={remove}>
                Remove video
              </Button>
            ) : null}
          </div>
          {settings.changedAt ? (
            <p className="text-xs text-ink-faint">
              Last changed {new Date(settings.changedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })} by{' '}
              {settings.changedByName}.
            </p>
          ) : null}
        </form>
      </Panel>
      <Panel title="On the site now">
        {settings.video ? (
          <YouTubeVideo key={settings.video.youtubeId} id={settings.video.youtubeId} title={settings.video.title} />
        ) : (
          <p className="text-sm text-ink-soft">No video. The home page shows its drawings.</p>
        )}
      </Panel>
    </div>
  );
}
