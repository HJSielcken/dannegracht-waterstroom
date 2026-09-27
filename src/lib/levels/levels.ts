// Boundary water levels for the Dannegracht sim: the Vecht level at one
// end, the Amsterdam-Rijnkanaal (ARK) level at the other.
//
// Live levels come from the `getLevels` remote function (src/routes/data.remote.ts),
// which calls the gauge APIs on the server (src/lib/server/levels.ts: Rijkswaterstaat
// for the ARK, HDSR Lizard for the Vecht); they don't allow browser origins.
import type { BoundaryLevels } from '../types';

/**
 * Fallback levels used until live levels are fetched, and by the server
 * for a gauge that can't be reached, so the sim always has *something* sane to run with.
 *
 * These are NOT live measurements — they are the regulated/typical target
 * levels ("streefpeil") for these water bodies, both close to NAP -0.40 m:
 *  - The Amsterdam-Rijnkanaal is centrally regulated by Rijkswaterstaat; the
 *    pand (reach) through Maarssen/Breukelen is commonly cited around
 *    NAP -0.40 m.
 *  - The Vecht at Breukelen sits in the boezem system shared by HDSR and
 *    Waternet/AGV, whose boezempeil is also commonly cited around
 *    NAP -0.40 m.
 * ASSUMPTION, not independently verified against a specific peilbesluit
 * document for this exact reach — treat as a reasonable default, not a
 * source of truth. Confirm against a current peilbesluit / waterinfo.rws.nl
 * before relying on the absolute values for anything beyond a plausible
 * simulation starting point.
 */
export const DEFAULT_LEVELS: BoundaryLevels = {
  vechtNapM: -0.4,
  arkNapM: -0.4,
};

/** Live levels and where they came from, as `getLevels` returns them. */
export interface LevelsResult {
  levels: BoundaryLevels;
  source: string;
  measuredAt: string;
}
