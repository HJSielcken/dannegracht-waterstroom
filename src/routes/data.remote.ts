// Remote functions: run on the server, called from the page like local functions.
import { query } from '$app/server';
import { aisSnapshot, subscribeAis, type AisSnapshot } from '$lib/server/ais';
import { serverEnv } from '$lib/server/env';
import { fetchLevelsPayload } from '$lib/server/levels';

/** How often the AIS stream sends the current boats (also its keep-alive). */
const AIS_INTERVAL_MS = 1000;

/** Live water levels of the Vecht and the ARK (streefpeil for a gauge that can't be reached). */
export const getLevels = query(() => fetchLevelsPayload(serverEnv()));

/**
 * Live AIS boats around the Dannegracht, as a stream of snapshots. Without an
 * AISSTREAM_API_KEY it sends one `disabled` snapshot and ends.
 */
export const getAis = query.live(async function* (): AsyncGenerator<AisSnapshot> {
  const env = serverEnv();
  if (!env.AISSTREAM_API_KEY) {
    yield { upstream: 'disabled', serverNow: Date.now(), boats: [] };
    return;
  }
  const leave = subscribeAis(env);
  try {
    while (true) {
      yield aisSnapshot();
      await new Promise((resolve) => setTimeout(resolve, AIS_INTERVAL_MS));
    }
  } finally {
    leave();
  }
});
