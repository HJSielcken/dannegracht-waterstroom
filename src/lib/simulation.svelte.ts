// State of the simulation page and its link to the simulation worker. The Svelte
// components read and change this; the map and the sidebar render from it.
//
// Everything that crosses to the worker with postMessage must be a plain object (not a
// deep $state proxy), so all state here is $state.raw and replaced, never mutated.
import { deadReckon, isUnderway } from './boats/aisMessages';
import { BoatNumbering } from './boats/numbering';
import { SimWaterLock } from './boats/simLock';
import { boatsToSimBoats } from './boats/toSim';
import { VirtualBoat, type VirtualBoatPresetId } from './boats/virtual';
import { ARK_ROUTE, DANNEGRACHT_ROUTE, fallbackScene } from './geo/fallback';
import { loadSceneFromOsm } from './geo/overpass';
import { projectScene, toLatLon, toMetric } from './geo/project';
import { DEFAULT_LEVELS } from './levels/levels';
import { KIND_DANNEGRACHT, LAND } from './sim/grid';
import type {
  Boat,
  BoundaryLevels,
  FlowField,
  FlowSample,
  LatLon,
  Probe,
  RiverCurrents,
  Scene,
  SimConfig,
  SimRequest,
  SimResponse,
  Vec2,
} from './types';
import { formatDuration } from './ui/field';
import { ScreenWakeLock } from './ui/wakeLock';

const DEFAULT_CONFIG: SimConfig = { cellSizeM: 3, manningN: 0.03, timeScale: 1 };
/**
 * Typical northward currents: the Vecht carries ~4 m³/s from the Weerdsluis (≈ 5 cm/s over
 * 30 m × 2.5 m), the ARK ~13 m³/s let in at Wijk bij Duurstede and Vreeswijk (≈ 2 cm/s over
 * 115 m × 5.5 m). See README.
 */
const DEFAULT_CURRENTS: RiverCurrents = { vechtMs: 0.05, arkMs: 0.02 };

/** Samples kept per probe for its history chart. */
export const HISTORY = 240;

export interface HistoryPoint {
  /** Velocity along the gracht axis in m/s; positive = towards the ARK. */
  along: number;
  speedMs: number;
  simTimeS: number;
  wallTime: Date;
}

/** Latest sample of a probe and its history (oldest first, at most HISTORY points). */
export interface Reading {
  sample: FlowSample;
  history: HistoryPoint[];
}

/** Boats as the AIS live query sends them. */
export interface AisBoats {
  /** Server clock when sent; the boats' `updatedAt` is on the server clock. */
  serverNow: number;
  boats: Boat[];
}

export class Simulation {
  scene = $state.raw<Scene>(fallbackScene());
  probes = $state.raw<Probe[]>([]);
  levels = $state.raw<BoundaryLevels>({ ...DEFAULT_LEVELS });
  levelsSource = $state('');
  currents = $state.raw<RiverCurrents>({ ...DEFAULT_CURRENTS });
  config = $state.raw<SimConfig>({ ...DEFAULT_CONFIG });
  running = $state(true);
  lockOpen = $state(true);
  /** Status line: geometry and grid, or a simulation error. */
  status = $state('Laden…');
  /** Simulated time of the latest flow field. */
  simTimeS = $state(0);
  field = $state.raw<FlowField | null>(null);
  /** Readings per probe id. */
  readings = $state.raw<Record<string, Reading>>({});
  /** Coordinate clicked on the map, sampled with the probes; `sample` is null until measured. */
  inspect = $state.raw<{ position: LatLon; sample: FlowSample | null } | null>(null);
  /** Boats to draw (virtual and AIS), and the number shown for each. */
  boats = $state.raw<Boat[]>([]);
  boatNumbers = $state.raw<Map<string, number>>(new Map());

  /** Unit vector along the Dannegracht from the Vecht mouth to the ARK mouth (metric frame). */
  readonly axis = $derived.by((): Vec2 => {
    const byId = (id: string) => this.scene.probes.find((p) => p.id === id)?.position;
    const a = byId('dannegracht-vecht-mouth');
    const b = byId('dannegracht-ark-mouth');
    if (!a || !b) return { x: -1, y: 0 };
    const pa = this.project(a);
    const pb = this.project(b);
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1;
    return { x: (pb.x - pa.x) / len, y: (pb.y - pa.y) / len };
  });

  readonly simTimeLabel = $derived(`Gesimuleerde tijd: ${formatDuration(this.simTimeS)}`);

  private worker: Worker | null = null;
  private wakeLock: ScreenWakeLock | null = null;
  private timers: ReturnType<typeof setInterval>[] = [];
  private virtualBoats: VirtualBoat[] = [];
  private aisBoats: Boat[] = [];
  /** AIS boats in simulated water are moved by the sim clock instead of by AIS (see simLock.ts). */
  private aisLock = new SimWaterLock();
  private boatNumbering = new BoatNumbering();
  private nextBoatId = 1;
  private nextProbeId = 1;
  /** Next number shown on a new probe's map marker and panel badge. */
  private nextProbeLabel: number;
  private sampleRequestId = 0;
  private pendingSample: { id: number; probes: Probe[]; inspect: LatLon | null } | null = null;
  /** Water body kind per grid cell of the current simulation (from the worker's 'ready'). */
  private gridKind: Int8Array | null = null;
  /** Grid size and placement of the current simulation (from its latest 'field'). */
  private gridGeometry: Pick<FlowField, 'nx' | 'ny' | 'cellSizeM' | 'originX' | 'originY'> | null =
    null;
  private defaultsSnapped = false;
  /** Default probes that must measure the gracht itself, not the Vecht or the ARK. */
  private readonly grachtProbeIds: Set<string>;
  /**
   * Simulated time the boats were last advanced to. Virtual and locked AIS boats run on the
   * simulation's clock, not the wall clock: in a hidden tab the browser throttles or freezes this
   * page (on Android the worker too), and a wall-clock step on return would move them far ahead of
   * the simulated water, or out of it. On the sim clock they pick up where the sim is.
   */
  private lastBoatSimS = 0;

  constructor() {
    this.probes = this.scene.probes.map((p, i) => ({ ...p, label: String(i + 1) }));
    this.nextProbeLabel = this.probes.length + 1;
    this.grachtProbeIds = new Set(this.scene.probes.map((p) => p.id));
  }

  project = (p: LatLon): Vec2 => toMetric(p, this.scene.origin);
  unproject = (v: Vec2): LatLon => toLatLon(v, this.scene.origin);

  /** Start the worker and the timers, then upgrade to live OSM geometry when reachable. */
  async start(): Promise<void> {
    this.wakeLock = new ScreenWakeLock();
    this.wakeLock.set(this.running);
    this.startWorker();
    this.timers.push(setInterval(() => this.requestSamples(), 250));
    this.timers.push(setInterval(() => this.moveBoats(), 100));
    try {
      const osm = await loadSceneFromOsm(AbortSignal.timeout(20000));
      if (this.worker && osm.waterBodies.some((w) => w.kind === 'dannegracht')) {
        this.scene = osm;
        this.startWorker();
      }
    } catch {
      // Fallback scene stays active; the status line already says so.
    }
  }

  destroy(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    this.worker?.terminate();
    this.worker = null;
    this.wakeLock?.set(false);
  }

  // -------------------------------------------------------------------------
  // Controls
  // -------------------------------------------------------------------------

  setLevels(levels: BoundaryLevels, source: string): void {
    this.levels = levels;
    this.levelsSource = source;
    this.send({ type: 'setLevels', levels });
  }

  setCurrents(currents: RiverCurrents): void {
    this.currents = currents;
    this.send({ type: 'setCurrents', currents });
  }

  setTimeScale(timeScale: number): void {
    this.config = { ...this.config, timeScale };
    this.send({ type: 'setConfig', config: { timeScale } });
  }

  toggleRunning(): void {
    this.running = !this.running;
    this.send({ type: 'run', running: this.running });
    this.wakeLock?.set(this.running);
  }

  /** Open or close the lock; the simulation restarts with the new geometry. */
  setLockOpen(open: boolean): void {
    this.lockOpen = open;
    this.startWorker();
  }

  // -------------------------------------------------------------------------
  // Probes and the point inspector
  // -------------------------------------------------------------------------

  moveProbe(id: string, position: LatLon): void {
    this.probes = this.probes.map((p) => (p.id === id ? { ...p, position } : p));
  }

  removeProbe(id: string): void {
    this.probes = this.probes.filter((p) => p.id !== id);
    const readings = { ...this.readings };
    delete readings[id];
    this.readings = readings;
  }

  inspectAt(position: LatLon | null): void {
    this.inspect = position ? { position, sample: null } : null;
  }

  /** Follow the inspected point as a new probe. */
  addProbeAtInspect(): void {
    const pos = this.inspect?.position;
    if (!pos) return;
    this.probes = [
      ...this.probes,
      {
        id: `probe-${this.nextProbeId++}`,
        name: `${pos.lat.toFixed(5)}, ${pos.lon.toFixed(5)}`,
        position: pos,
        label: String(this.nextProbeLabel++),
      },
    ];
    this.inspect = null;
  }

  // -------------------------------------------------------------------------
  // Boats
  // -------------------------------------------------------------------------

  launchBoat(preset: VirtualBoatPresetId, route: string, speedMs: number): void {
    const [waterway, direction] = route.split(':');
    const path = (waterway === 'danne' ? DANNEGRACHT_ROUTE : ARK_ROUTE).map((p) => ({ ...p }));
    if (path.length < 2) return;
    if (direction === 'reverse') path.reverse();
    this.virtualBoats.push(
      new VirtualBoat({
        id: `virtual-${this.nextBoatId++}`,
        preset,
        path,
        speedMs,
        mode: 'stop',
      }),
    );
  }

  clearBoats(): void {
    this.virtualBoats = [];
  }

  /** Take the latest AIS boats, moving their timestamps from the server's clock to ours. */
  setAisBoats({ serverNow, boats }: AisBoats): void {
    const offset = Date.now() - serverNow;
    this.aisBoats = boats.map((b) => ({ ...b, updatedAt: b.updatedAt + offset }));
  }

  private moveBoats(): void {
    // A restarted worker starts again at 0 s; don't move boats backwards.
    const dt = Math.max(0, this.simTimeS - this.lastBoatSimS);
    this.lastBoatSimS = this.simTimeS;
    for (const vb of this.virtualBoats) vb.advance(dt);
    this.aisLock.advance(dt);
    const wallNow = Date.now();
    const virtual = this.virtualBoats.map((vb) => vb.toBoat(wallNow));
    // Moored boats are left out: on the map they only clutter the gracht and the list.
    const ais = this.aisLock.apply(
      this.aisBoats.filter(isUnderway).map((b) => deadReckon(b, wallNow)),
      (p) => this.inSimWater(p),
      wallNow,
    );
    this.send({ type: 'setBoats', boats: boatsToSimBoats([...virtual, ...ais.sim], this.project) });
    this.boats = [...virtual, ...ais.shown];
    this.boatNumbers = this.boatNumbering.assign(this.boats.map((b) => b.id));
  }

  /** Whether `p` lies on a water cell of the running simulation's grid. */
  private inSimWater(p: LatLon): boolean {
    const g = this.gridGeometry;
    const kind = this.gridKind;
    if (!kind || !g || kind.length !== g.nx * g.ny) return false;
    const v = this.project(p);
    const i = Math.floor((v.x - g.originX) / g.cellSizeM);
    const j = Math.floor((v.y - g.originY) / g.cellSizeM);
    if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return false;
    return kind[j * g.nx + i] !== LAND;
  }

  // -------------------------------------------------------------------------
  // Worker
  // -------------------------------------------------------------------------

  private send(msg: SimRequest): void {
    this.worker?.postMessage(msg);
  }

  private startWorker(): void {
    this.worker?.terminate();
    const worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    worker.onmessage = (e: MessageEvent<SimResponse>) => this.onMessage(e.data);
    worker.onerror = (e) => {
      this.status = `Fout in simulatie: ${e.message}`;
    };
    const scene: Scene = {
      ...this.scene,
      structures: this.scene.structures.map((s) =>
        s.kind === 'lock' ? { ...s, blocksFlow: !this.lockOpen } : s,
      ),
    };
    this.send({
      type: 'init',
      scene: projectScene(scene),
      config: this.config,
      levels: this.levels,
      currents: this.currents,
    });
  }

  private onMessage(msg: SimResponse): void {
    switch (msg.type) {
      case 'ready':
        this.gridKind = msg.kind;
        this.gridGeometry = null;
        this.defaultsSnapped = false;
        this.status = `Geometrie: ${this.scene.source === 'osm' ? 'OpenStreetMap' : 'ingebouwde schets'} · rooster ${msg.nx} × ${msg.ny} cellen van ${this.config.cellSizeM} m`;
        this.send({ type: 'run', running: this.running });
        break;
      case 'field':
        this.gridGeometry = msg.field;
        this.field = msg.field;
        this.snapProbes(msg.field);
        this.simTimeS = msg.field.timeS;
        break;
      case 'samples': {
        const pending = this.pendingSample;
        if (msg.requestId !== pending?.id) break;
        const n = pending.probes.length;
        this.recordSamples(pending.probes, msg.samples.slice(0, n));
        if (this.inspect && this.inspect.position === pending.inspect) {
          this.inspect = { position: pending.inspect, sample: msg.samples[n] ?? null };
        }
        this.pendingSample = null;
        break;
      }
      case 'error':
        this.status = `Fout in simulatie: ${msg.message}`;
        break;
    }
  }

  private requestSamples(): void {
    if (!this.worker || this.pendingSample) return;
    const probes = this.probes;
    const inspect = this.inspect?.position ?? null;
    const id = ++this.sampleRequestId;
    this.pendingSample = { id, probes, inspect };
    const points = probes.map((p) => this.project(p.position));
    if (inspect) points.push(this.project(inspect));
    this.send({ type: 'sample', requestId: id, points });
    // Drop a request that never got an answer (e.g. worker restarted).
    setTimeout(() => {
      if (this.pendingSample?.id === id) this.pendingSample = null;
    }, 2000);
  }

  private recordSamples(probes: Probe[], samples: FlowSample[]): void {
    const next = { ...this.readings };
    const axis = this.axis;
    const current = new Set(this.probes.map((p) => p.id));
    probes.forEach((probe, idx) => {
      const sample = samples[idx];
      // Skip a probe removed while its sample was on the way.
      if (!sample || !current.has(probe.id)) return;
      const history = next[probe.id]?.history ?? [];
      if (sample.wet) {
        const along = sample.u * axis.x + sample.v * axis.y;
        history.push({
          along,
          speedMs: sample.speedMs,
          simTimeS: this.simTimeS,
          wallTime: new Date(),
        });
        if (history.length > HISTORY) history.shift();
      }
      next[probe.id] = { sample, history };
    });
    this.readings = next;
  }

  /** Nearest wet Dannegracht cell centre within maxM of `a`, or null. */
  private nearestGrachtCell(
    field: FlowField,
    a: Vec2,
    maxM: number,
  ): { p: Vec2; d: number } | null {
    const kind = this.gridKind;
    if (!kind || kind.length !== field.nx * field.ny) return null;
    let best: { p: Vec2; d: number } | null = null;
    for (let j = 0; j < field.ny; j++) {
      for (let i = 0; i < field.nx; i++) {
        const c = j * field.nx + i;
        if (!field.wet[c] || kind[c] !== KIND_DANNEGRACHT) continue;
        const x = field.originX + (i + 0.5) * field.cellSizeM;
        const y = field.originY + (j + 0.5) * field.cellSizeM;
        const d = Math.hypot(x - a.x, y - a.y);
        if (d < maxM && (!best || d < best.d)) best = { p: { x, y }, d };
      }
    }
    return best;
  }

  /**
   * Keep the default probes on the gracht: they move to the nearest Dannegracht cell when they
   * fall on land or in a river (e.g. with live OSM geometry, which differs from the fallback
   * sketch). Only Dannegracht cells count, so a probe near the Vecht does not end up measuring it.
   */
  private snapProbes(field: FlowField): void {
    if (!this.gridKind || this.defaultsSnapped) return;
    this.defaultsSnapped = true;
    let moved = false;
    const probes = this.probes.map((probe) => {
      if (!this.grachtProbeIds.has(probe.id)) return probe;
      const hit = this.nearestGrachtCell(field, this.project(probe.position), 150);
      if (!hit || hit.d <= 0.75 * field.cellSizeM) return probe;
      moved = true;
      return { ...probe, position: this.unproject(hit.p) };
    });
    if (moved) this.probes = probes;
  }
}
