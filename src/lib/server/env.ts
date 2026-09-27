// Server configuration from environment variables; see README.md (Docker).
import { env as e } from '$env/dynamic/private';

export interface Env {
  AIS_BBOX_SOUTH: string;
  AIS_BBOX_WEST: string;
  AIS_BBOX_NORTH: string;
  AIS_BBOX_EAST: string;
  RWS_ARK_LOCATION_CODE: string;
  HDSR_VECHT_TIMESERIES_UUID: string;
  /** Secret; never sent to the browser. */
  AISSTREAM_API_KEY: string;
}

/** Read at call time, so `$env/dynamic/private` is populated (not at import). */
export function serverEnv(): Env {
  return {
    AISSTREAM_API_KEY: e.AISSTREAM_API_KEY ?? '',
    AIS_BBOX_SOUTH: e.AIS_BBOX_SOUTH || '52.15',
    AIS_BBOX_WEST: e.AIS_BBOX_WEST || '4.97',
    AIS_BBOX_NORTH: e.AIS_BBOX_NORTH || '52.20',
    AIS_BBOX_EAST: e.AIS_BBOX_EAST || '5.03',
    // Rijkswaterstaat gauge on the ARK at Maarssen, about 4 km from the Dannegracht.
    RWS_ARK_LOCATION_CODE: e.RWS_ARK_LOCATION_CODE || 'maarssen.kanaal',
    // HDSR gauge "DAALSEWEG_2153-w_Vecht" (H.G.15, m NAP) at Oud-Zuilen, the nearest
    // Vecht gauge upstream of Breukelen on the same boezem (about 9 km along the river).
    HDSR_VECHT_TIMESERIES_UUID:
      e.HDSR_VECHT_TIMESERIES_UUID || '66ca9d96-6454-411f-a2a5-65c51225befe',
  };
}
