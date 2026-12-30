// The home page's video, chosen by an admin (Staff area → Home page video).
// Runs on the server, when the home page is built or refreshed.

import type { HomeVideo } from './types';

const API = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');

/** The video to show, or null for none (the home page shows its drawings). */
export async function homeVideo(): Promise<HomeVideo | null> {
  try {
    const response = await fetch(`${API}/site`, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`The API answered ${response.status} for the home page video`);
    const body = (await response.json()) as { data: { homeVideo: HomeVideo | null } };
    return body.data.homeVideo;
  } catch (error) {
    // On the live site, failing keeps the last good home page and tries again
    // on the next visit. A build or a local run has no last page to keep.
    const building = process.env.NEXT_PHASE === 'phase-production-build';
    if (building || process.env.NODE_ENV !== 'production') return null;
    throw error;
  }
}
