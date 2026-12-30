'use client';

// An upright YouTube video that starts by itself, without sound (browsers
// block video that starts with sound), repeats, and stops while it's off
// screen. It doesn't start by itself for people who asked their device for
// less motion or less data.
//
// Our buttons talk to YouTube's player with messages, so none of YouTube's
// code runs on our own page. They sit under the player because YouTube
// doesn't allow anything on top of it.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from './marketing';

const PLAYER = 'https://www.youtube-nocookie.com';
const PLAYING = 1;
const BUFFERING = 3;

function autoplayAllowed() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !connection?.saveData;
}

function playerUrl(id: string) {
  const options = new URLSearchParams({
    autoplay: autoplayAllowed() ? '1' : '0',
    mute: '1',
    loop: '1',
    playlist: id, // YouTube only repeats a single video when it's also its own playlist
    playsinline: '1',
    rel: '0',
    enablejsapi: '1',
    origin: window.location.origin,
  });
  return `${PLAYER}/embed/${id}?${options}`;
}

function send(frame: HTMLIFrameElement | null, message: Record<string, unknown>) {
  frame?.contentWindow?.postMessage(JSON.stringify(message), PLAYER);
}

function command(frame: HTMLIFrameElement | null, func: string, ...args: unknown[]) {
  send(frame, { event: 'command', func, args });
}

const noChanges = () => () => {};

const BUTTON =
  'inline-flex h-11 items-center justify-center gap-2 rounded-full bg-navy text-sm font-semibold text-cream transition-colors hover:bg-coral';

export function YouTubeVideo({ id, title }: { id: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // The address depends on the visitor's device, so only the browser can write it.
  const src = useSyncExternalStore(noChanges, () => playerUrl(id), () => null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const playingNow = useRef(false);
  /** Paused because it went off screen, so it should carry on when it's back. */
  const resume = useRef(false);

  // YouTube reports when it starts, stops or is muted, including with its own buttons.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== PLAYER || event.source !== frame.current?.contentWindow || typeof event.data !== 'string') return;
      try {
        const { info } = JSON.parse(event.data) as { info?: { playerState?: number; muted?: boolean } | null };
        if (typeof info?.playerState === 'number') {
          playingNow.current = info.playerState === PLAYING || info.playerState === BUFFERING;
          setPlaying(playingNow.current);
        }
        if (typeof info?.muted === 'boolean') setMuted(info.muted);
      } catch {
        /* not one of the player's reports */
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!box.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting && playingNow.current) {
          resume.current = true;
          command(frame.current, 'pauseVideo');
        } else if (entry.isIntersecting && resume.current) {
          resume.current = false;
          command(frame.current, 'playVideo');
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  function toggleSound() {
    if (muted) {
      command(frame.current, 'unMute');
      command(frame.current, 'playVideo');
    } else {
      command(frame.current, 'mute');
    }
  }

  return (
    <div>
      <div ref={box} className="overflow-hidden rounded-[26px] border-[10px] border-sky bg-navy">
        {/* The shape goes on the inside, so the frame doesn't squeeze it and leave black bars. */}
        <div className="aspect-[9/16]">
          {src ? (
            <iframe
              ref={frame}
              src={src}
              title={title || 'Note by Note video'}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => send(frame.current, { event: 'listening', id, channel: 'widget' })}
              className="h-full w-full"
            />
          ) : null}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={toggleSound} className={`${BUTTON} flex-1 px-4`}>
          <Icon name={muted ? 'muted' : 'sound'} className="size-5" />
          {muted ? 'Sound on' : 'Sound off'}
        </button>
        <button
          type="button"
          onClick={() => command(frame.current, playing ? 'pauseVideo' : 'playVideo')}
          aria-label={playing ? 'Pause video' : 'Play video'}
          className={`${BUTTON} w-11`}
        >
          <Icon name={playing ? 'pause' : 'play'} className="size-5" />
        </button>
      </div>
    </div>
  );
}
