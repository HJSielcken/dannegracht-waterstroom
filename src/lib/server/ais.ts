// Live AIS from aisstream.io, merged into a boat list on the server. The browser reads it
// through the `getAis` live query (src/routes/data.remote.ts); the API key stays here.
//
// All browsers share ONE upstream connection: aisstream.io rate-limits
// connections per API key and answers with HTTP 429 when a connection is
// opened per tab (or per client reconnect). The upstream is opened when the
// first subscriber arrives, kept for a grace period after the last one leaves (so
// page reloads don't churn it), and reconnected with exponential backoff.
//
// Messages are merged per MMSI into tracks here rather than relayed one by one: a live
// query only delivers the latest value, so a client that falls behind gets the whole
// current picture instead of missing the messages in between.
import { WebSocket } from 'ws';
import {
  applyAisMessage,
  parseAisRawMessage,
  pruneStaleTracks,
  STALE_AFTER_MS,
  trackToBoat,
  type AisTrack,
} from '$lib/boats/aisMessages';
import type { Boat } from '$lib/types';
import type { Env } from './env';
import { AISSTREAM_URL, subscriptionMessage } from './subscription';

const INITIAL_BACKOFF_MS = 5_000;
const MAX_BACKOFF_MS = 5 * 60_000;
/** Minimum wait after aisstream.io answers 429 Too Many Requests. */
const RATE_LIMITED_BACKOFF_MS = 60_000;
/** Keep the upstream open this long after the last subscriber leaves. */
const IDLE_CLOSE_MS = 60_000;

export type AisUpstream = 'disabled' | 'connecting' | 'open' | 'reconnecting';

/** What the `getAis` live query sends to the browser. */
export interface AisSnapshot {
  upstream: AisUpstream;
  /** Server clock (epoch ms) when the snapshot was made; boats' `updatedAt` is on this clock. */
  serverNow: number;
  boats: Boat[];
}

let subscribers = 0;
let upstream: WebSocket | null = null;
let upstreamOpen = false;
let backoffMs = INITIAL_BACKOFF_MS;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let tracks = new Map<number, AisTrack>();

/** Count a subscriber and connect upstream if needed. Call the returned function to leave. */
export function subscribeAis(env: Env): () => void {
  subscribers++;
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  if (!upstream && !reconnectTimer) connectUpstream(env);
  let left = false;
  return () => {
    if (left) return;
    left = true;
    subscribers--;
    if (subscribers === 0) idleTimer = setTimeout(closeUpstream, IDLE_CLOSE_MS);
  };
}

/** Current boats heard from within STALE_AFTER_MS. */
export function aisSnapshot(): AisSnapshot {
  const now = Date.now();
  tracks = pruneStaleTracks(tracks, now, STALE_AFTER_MS);
  const boats: Boat[] = [];
  for (const track of tracks.values()) {
    // A report can be minutes old on arrival; don't show a fix older than the cutoff.
    if (track.positionAt !== undefined && now - track.positionAt > STALE_AFTER_MS) continue;
    const boat = trackToBoat(track);
    if (boat) boats.push(boat);
  }
  const state: AisUpstream = upstreamOpen ? 'open' : reconnectTimer ? 'reconnecting' : 'connecting';
  return { upstream: state, serverNow: now, boats };
}

function connectUpstream(env: Env): void {
  reconnectTimer = null;
  if (subscribers === 0) return;

  const socket = new WebSocket(AISSTREAM_URL);
  upstream = socket;
  let rateLimited = false;

  socket.on('open', () => {
    upstreamOpen = true;
    socket.send(subscriptionMessage(env));
  });
  socket.on('message', (raw) => {
    backoffMs = INITIAL_BACKOFF_MS;
    // aisstream.io sends JSON in binary frames.
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.toString());
    } catch {
      return; // Not JSON (e.g. an error string).
    }
    const msg = parseAisRawMessage(parsed);
    if (!msg) return;
    const mmsi = msg.MetaData.MMSI;
    tracks.set(mmsi, applyAisMessage(tracks.get(mmsi), msg, Date.now()));
  });
  socket.on('error', (err) => {
    rateLimited = /\b429\b/.test(err.message);
    console.error('aisstream.io:', err.message);
  });
  socket.on('close', () => {
    if (upstream !== socket) return; // closed on purpose by closeUpstream()
    upstream = null;
    upstreamOpen = false;
    if (subscribers === 0) return;
    const delay = rateLimited ? Math.max(backoffMs, RATE_LIMITED_BACKOFF_MS) : backoffMs;
    backoffMs = Math.min(delay * 2, MAX_BACKOFF_MS);
    console.error(`aisstream.io: reconnecting in ${Math.round(delay / 1000)} s`);
    reconnectTimer = setTimeout(() => connectUpstream(env), delay);
  });
}

function closeUpstream(): void {
  idleTimer = null;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  const socket = upstream;
  upstream = null;
  upstreamOpen = false;
  socket?.terminate();
}
