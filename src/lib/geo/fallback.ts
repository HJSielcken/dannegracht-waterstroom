// Bundled schematic scene used when the live Overpass query (src/geo/overpass.ts) is
// unavailable (offline, blocked, or erroring). See src/geo/RESEARCH.md for sources and
// confidence levels. Geometry is schematic (centerlines buffered to a width), not
// survey-accurate: the Vecht and the Danne follow OpenStreetMap, the ARK a hand trace.

import type { LatLon, Probe, Scene, Structure, WaterBody } from '../types';
import { bufferCenterline } from './buffer';
import { toLatLon, toMetric } from './project';

/** Origin of the local metric frame: near the Dannegracht, close to Brugstraat. */
export const FALLBACK_ORIGIN: LatLon = { lat: 52.1732, lon: 4.9985 };

// ---------------------------------------------------------------------------
// Centerlines (see RESEARCH.md — ESTIMATED / schematic, not survey data)
// ---------------------------------------------------------------------------

// The Vecht and the Danne follow the OpenStreetMap waterways (Vecht: way 194814569; Danne,
// tagged Kerkvaart: relation 2688173), fetched from the OSM API on 2026-09-27. Each point is
// moved to the middle between the banks of the OSM water areas along the way, and the Vecht's
// half-width is measured there too. The ARK was traced from a screenshot of the app over the
// OSM basemap (2026-09-25); accuracy roughly 10-20 m.

/**
 * River Vecht through Breukelen, north to south, with its half-width (m) at each point: 7-12 m
 * through the village, wider north and south of it. Half-widths are at least 7 m, so the river
 * stays a few 3 m grid cells wide where the OSM water area narrows under the bridges.
 */
const VECHT: [LatLon, number][] = [
  [{ lat: 52.179, lon: 5.00417 }, 17.5], // cut off at JUNCTION_BBOX.north (src/geo/overpass.ts)
  [{ lat: 52.17855, lon: 5.0039 }, 20.5],
  [{ lat: 52.17773, lon: 5.0036 }, 18],
  [{ lat: 52.17708, lon: 5.00341 }, 14],
  [{ lat: 52.17625, lon: 5.00322 }, 11],
  [{ lat: 52.17544, lon: 5.00318 }, 10],
  [{ lat: 52.17464, lon: 5.00316 }, 11],
  [{ lat: 52.1743, lon: 5.00322 }, 9.5],
  [{ lat: 52.17374, lon: 5.00351 }, 12],
  [{ lat: 52.17315, lon: 5.0039 }, 11],
  [{ lat: 52.17274, lon: 5.00434 }, 8],
  [{ lat: 52.17249, lon: 5.00464 }, 7.5],
  [{ lat: 52.1723, lon: 5.00488 }, 7],
  [{ lat: 52.17212, lon: 5.00512 }, 9],
  [{ lat: 52.17202, lon: 5.00522 }, 11], // Danne mouth
  [{ lat: 52.17179, lon: 5.0056 }, 9],
  [{ lat: 52.17152, lon: 5.00604 }, 8.5],
  [{ lat: 52.1714, lon: 5.00621 }, 10],
  [{ lat: 52.17123, lon: 5.00644 }, 11],
  [{ lat: 52.17087, lon: 5.00692 }, 13],
  [{ lat: 52.17033, lon: 5.00768 }, 13],
  [{ lat: 52.17, lon: 5.0081 }, 13],
  [{ lat: 52.1697, lon: 5.00843 }, 15],
  [{ lat: 52.16938, lon: 5.00868 }, 17.5],
  [{ lat: 52.16902, lon: 5.00897 }, 18],
  [{ lat: 52.16875, lon: 5.00918 }, 18.5],
  [{ lat: 52.16845, lon: 5.00933 }, 18],
  [{ lat: 52.16816, lon: 5.0094 }, 18],
  [{ lat: 52.16778, lon: 5.00948 }, 19],
  [{ lat: 52.16715, lon: 5.00962 }, 18.5],
  [{ lat: 52.1667, lon: 5.00972 }, 19],
];

/**
 * The Danne / Dannegracht (Kerkvaart in OSM), from the Vecht (east, at the Kerkbrink) along the
 * Stationsweg to the Amsterdam-Rijnkanaal (west). It starts on the Vecht centerline and ends on
 * the ARK centerline.
 */
const DANNE_CENTERLINE: LatLon[] = [
  { lat: 52.172029, lon: 5.005244 }, // Vecht
  { lat: 52.171917, lon: 5.004887 },
  { lat: 52.171812, lon: 5.004401 },
  { lat: 52.171735, lon: 5.003836 },
  { lat: 52.171705, lon: 5.003621 },
  { lat: 52.171642, lon: 5.003213 },
  { lat: 52.171608, lon: 5.002912 },
  { lat: 52.171597, lon: 5.002783 },
  { lat: 52.171542, lon: 5.002172 },
  { lat: 52.171534, lon: 5.001952 },
  { lat: 52.171517, lon: 5.001537 },
  { lat: 52.171406, lon: 5.000085 },
  { lat: 52.171314, lon: 4.99906 },
  { lat: 52.171231, lon: 4.998163 },
  { lat: 52.171167, lon: 4.997458 },
  { lat: 52.171051, lon: 4.996058 },
  { lat: 52.171012, lon: 4.995629 },
  { lat: 52.17096, lon: 4.994735 }, // ARK
];

/** Amsterdam-Rijnkanaal west of Breukelen centre, north to south, running slightly NNW-SSE. */
const ARK_CENTERLINE: LatLon[] = [
  { lat: 52.179, lon: 4.99416 }, // cut off at JUNCTION_BBOX.north (src/geo/overpass.ts)
  { lat: 52.17702, lon: 4.9942 },
  { lat: 52.17253, lon: 4.99452 },
  { lat: 52.16953, lon: 4.99493 },
  { lat: 52.16653, lon: 4.99537 },
];

/** Route through the Dannegracht, Vecht side first; used for virtual boats. */
export const DANNEGRACHT_ROUTE: readonly LatLon[] = DANNE_CENTERLINE;

/**
 * Route along the Amsterdam-Rijnkanaal, north to south; used for virtual boats. Follows the
 * ARK centerline but stops ~80 m short of both ends, so even a 110 m vessel stays in the water
 * when it turns around.
 */
export const ARK_ROUTE: readonly LatLon[] = [
  { lat: 52.17828, lon: 4.99417 },
  ...ARK_CENTERLINE.slice(1, -1),
  { lat: 52.16725, lon: 4.99527 },
];

/**
 * How far the Danne polygon runs on past each river's centerline, so the schematic
 * water bodies clearly overlap instead of only touching at the junction. Both stay
 * inside the far bank (Vecht half-width 11 m at the mouth, ARK half-width 57 m).
 */
const DANNE_OVERLAP_VECHT_M = 5;
const DANNE_OVERLAP_ARK_M = 20;

/** Prolongs a polyline straight on at both ends by the given distances (metres). */
function extendPolyline(line: LatLon[], startM: number, endM: number): LatLon[] {
  const pts = line.map((p) => toMetric(p, FALLBACK_ORIGIN));
  const prolong = (from: { x: number; y: number }, to: { x: number; y: number }, d: number) => {
    const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return toLatLon(
      { x: to.x + ((to.x - from.x) / len) * d, y: to.y + ((to.y - from.y) / len) * d },
      FALLBACK_ORIGIN,
    );
  };
  const n = pts.length;
  return [prolong(pts[1]!, pts[0]!, startM), ...line, prolong(pts[n - 2]!, pts[n - 1]!, endM)];
}

// ---------------------------------------------------------------------------
// Widths / depths (see RESEARCH.md)
// ---------------------------------------------------------------------------

// The Vecht's half-width varies along its course, see VECHT.
/** OSM: 3-7.5 m wide. 6 m keeps it two 3 m grid cells wide along its whole length. */
const DANNE_HALF_WIDTH_M = 3;
const ARK_HALF_WIDTH_M = 57; // ~115 m wide (screenshot)

const VECHT_DEPTH_M = 2.5;
const DANNE_DEPTH_M = 1.8;
const ARK_DEPTH_M = 5.5;

function waterBody(
  id: string,
  kind: WaterBody['kind'],
  name: string,
  centerline: LatLon[],
  halfWidthM: number | number[],
  depthM: number,
): WaterBody {
  return {
    id,
    kind,
    name,
    rings: [bufferCenterline(centerline, halfWidthM, FALLBACK_ORIGIN)],
    depthM,
  };
}

// ---------------------------------------------------------------------------
// Structures (see RESEARCH.md for sourcing/confidence of each)
// ---------------------------------------------------------------------------

const DANNE_METRIC = DANNE_CENTERLINE.map((p) => toMetric(p, FALLBACK_ORIGIN));
const DANNE_SEGMENTS = DANNE_METRIC.slice(1).map((b, i) =>
  Math.hypot(b.x - DANNE_METRIC[i]!.x, b.y - DANNE_METRIC[i]!.y),
);
const DANNE_LENGTH_M = DANNE_SEGMENTS.reduce((a, b) => a + b, 0);

/** Point at fraction t (0 = Vecht, 1 = ARK) of the length along the Danne centerline. */
function alongDanne(t: number): LatLon {
  const pts = DANNE_METRIC;
  const seg = DANNE_SEGMENTS;
  let remaining = t * DANNE_LENGTH_M;
  for (let i = 0; i < seg.length; i++) {
    const len = seg[i]!;
    if (remaining <= len || i === seg.length - 1) {
      const f = len > 0 ? Math.min(1, remaining / len) : 0;
      const a = pts[i]!;
      const b = pts[i + 1]!;
      return toLatLon({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, FALLBACK_ORIGIN);
    }
    remaining -= len;
  }
  return DANNE_CENTERLINE[DANNE_CENTERLINE.length - 1]!;
}

const structures: Structure[] = [
  {
    id: 'schutsluis-dannegracht',
    kind: 'lock',
    name: 'Schutsluis Dannegracht (rijksmonument, bij Straatweg/Kerkbrink)',
    position: alongDanne(0.32),
    blocksFlow: true,
  },
  {
    id: 'brug-stationsweg-1',
    kind: 'bridge',
    name: 'Ophaalbrug Stationsweg 1',
    position: alongDanne(0.1),
    blocksFlow: false,
    openFraction: 0.85,
  },
  {
    id: 'brug-stationsweg-37',
    kind: 'bridge',
    name: 'Ophaalbrug Stationsweg 37',
    position: alongDanne(0.25),
    blocksFlow: false,
    openFraction: 0.85,
  },
  {
    id: 'straatwegbrug',
    kind: 'bridge',
    name: 'Straatwegbrug (Straatweg/Kerkbrink, bij de oude sluis)',
    position: alongDanne(0.35),
    blocksFlow: false,
    openFraction: 0.8,
  },
  {
    id: 'brug-molenwerf',
    kind: 'bridge',
    name: 'Ophaalbrug Molenwerf 14',
    position: alongDanne(0.55),
    blocksFlow: false,
    openFraction: 0.85,
  },
  {
    id: 'brug-dannegracht-9',
    kind: 'bridge',
    name: 'Ophaalbrug Dannegracht 9',
    position: alongDanne(0.75),
    blocksFlow: false,
    openFraction: 0.85,
  },
];

// ---------------------------------------------------------------------------
// Probes
// ---------------------------------------------------------------------------

/** Probe set shared with the live OSM scene (src/geo/overpass.ts) so switching sources
 *  keeps the same probes. */
export const FALLBACK_PROBES: Probe[] = [
  {
    // The centerline starts on the Vecht centerline; its bank is ~11 m further, so this
    // sits ~20 m inside the gracht.
    id: 'dannegracht-vecht-mouth',
    name: 'Dannegracht bij de Vecht',
    position: alongDanne(30 / DANNE_LENGTH_M),
  },
  {
    // The centerline ends on the ARK centerline, 57 m from its bank, so this sits ~20 m
    // inside the gracht.
    id: 'dannegracht-ark-mouth',
    name: 'Dannegracht bij het Amsterdam-Rijnkanaal',
    position: alongDanne(1 - (ARK_HALF_WIDTH_M + 20) / DANNE_LENGTH_M),
  },
  {
    id: 'dannegracht-midway',
    name: 'Dannegracht (midden)',
    position: alongDanne(0.5),
  },
];

// ---------------------------------------------------------------------------

/** Bundled offline schematic scene. See src/geo/RESEARCH.md for provenance. */
export function fallbackScene(): Scene {
  return {
    origin: FALLBACK_ORIGIN,
    waterBodies: [
      waterBody(
        'vecht',
        'vecht',
        'Vecht',
        VECHT.map(([p]) => p),
        VECHT.map(([, w]) => w),
        VECHT_DEPTH_M,
      ),
      waterBody(
        'dannegracht',
        'dannegracht',
        'Dannegracht',
        extendPolyline(DANNE_CENTERLINE, DANNE_OVERLAP_VECHT_M, DANNE_OVERLAP_ARK_M),
        DANNE_HALF_WIDTH_M,
        DANNE_DEPTH_M,
      ),
      waterBody(
        'ark',
        'ark',
        'Amsterdam-Rijnkanaal',
        ARK_CENTERLINE,
        ARK_HALF_WIDTH_M,
        ARK_DEPTH_M,
      ),
    ],
    structures,
    probes: FALLBACK_PROBES,
    source: 'fallback',
  };
}
