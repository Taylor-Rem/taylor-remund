/**
 * /dev/world/ (WD1): the house round the live bench, the sky (or its stand-in) beyond the glass, five views and the
 * travel between them. Development only; nothing of it ships.
 *
 * The bench is the real one, booted as /dev/bench/ boots it (shell/bench-stage.ts), with the room's own walls,
 * floor and window left out (the house is the room now) and its back wall cut to the service wall between the hall's
 * two north posts. The house is one more station view. In the bench's view the bench's camera rig drives and every
 * input reaches the bench; in the others the camera is the house's, a veil keeps the pointer off the bench, and the
 * bench's keys are held back.
 */
import { Color, Vector3, type PerspectiveCamera } from 'three';
import { benchGlue, startBench } from '../../workshop/shell/bench-stage.ts';
import { earlyPhysics } from '../../workshop/shell/early.ts';
import { listPieces } from '../../workshop/view/catalogue/registry.ts';
import { piece } from '../../workshop/view/kit/compose.ts';
import type { Piece } from '../../workshop/view/kit/types.ts';
import type { StationViewFactory } from '../../workshop/view/types.ts';
import { realize as realizeWith } from '../../workshop/view/kit/realize.ts';
import { DEFAULT_PRESENTATION, VIEWS, WEATHERS, type Outside, type Pose, type Presentation, type SkyState, type ViewId, type Weather } from '../../workshop/view/world/contract.ts';
import { buildHouse, mountHouse, type MountedHouse } from '../../workshop/view/world/house/index.ts';
import { LEAN, benchHeard, poseFor, turnLimits } from '../../workshop/view/world/house/views.ts';
import { Mixer } from '../../workshop/audio/mixer.ts';
import { HeadTurn, TURN_KEYS } from '../../workshop/view/world/house/turn.ts';
import { coveredControls, watchControls } from './controls.ts';
import { smoother, travel, type Travel } from '../../workshop/view/world/house/travel.ts';
import { standInSky } from '../../workshop/view/world/house/stand-in.ts';
import { SERVICE, clear } from '../../workshop/view/world/house/layout.ts';
import { FREE, FREE_CODES, benchHeardAt, decode, encode, fromPose, inputOf, lensBy, look as freeLook, nearestPlace, step as freeStep, toPose, wheelSpeed, type FreePose, type FreeState } from './free.ts';
import { createWorldSound } from '../../workshop/view/world/sound/index.ts';
import { discover } from './discover.ts';
import { mountSoundSwitch } from './sound-switch.ts';
import { createLook } from './look.ts';
import { releaseOnLeave } from './leave-bench.ts';
import { BENCH_POSTERS } from '../../workshop/shell/bench-pictures.ts';
import { bandFor } from '../../workshop/shell/poster.ts';

type How = 'travel' | 'cut' | 'dissolve';
/** Somewhere a visitor types (the repository's rule, as sky-control.ts, ui/controls/list.ts and shell/boot.ts have it). */
const editable = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
/** A key the page's own keys may take: none typed into a field, none another handler took, no held key's repeats. */
const pageKey = (e: KeyboardEvent): boolean => !e.defaultPrevented && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !editable(e.target);
const isView = (v: string | null): v is ViewId => v !== null && (VIEWS as readonly string[]).includes(v);

export async function bootWorld(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const reducedMotion = q.get('motion') === 'reduced' || (q.get('motion') !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  const root = document.getElementById('stage-root')!;
  const veil = document.getElementById('veil')!;
  const fade = document.getElementById('fade') as HTMLCanvasElement;
  const hud = document.getElementById('hud')!;
  const nav = document.getElementById('views')!;
  const hudOn = q.get('hud') !== '0';
  if (!hudOn) {
    hud.style.display = 'none';
    // the stills: no control over the picture
    document.getElementById('sky')!.style.display = 'none';
    if (q.get('nav') === '0') nav.style.display = 'none';
  }
  const t0 = performance.now();

  // ---- what is there: the sky's code, the things' code, the sky's control
  const found = await discover(q);
  const build = buildHouse(found.thingOf);
  const tBuild = performance.now() - t0;

  // ---- the bench's room: the house is the room now. Its floor, its ends and its window go; its back wall is cut to the
  // service wall between the hall's two north posts, run to the floor, with no fall-off at its ends
  // (a piece renamed on the bench's side must not slip its old room into the house unseen: a missing one stops here)
  const { entries } = await listPieces();
  const missing = ['floor', 'room-left', 'room-right', 'window', 'back-wall'].filter((n) => !entries.some((x) => x.name === n));
  if (missing.length) {
    const msg = `world: the bench's room pieces ${missing.join(', ')} are gone from the registry; the house cannot take the room's place`;
    hud.style.display = 'block';
    hud.textContent = msg;
    throw new Error(msg);
  }
  const blank = (): Piece => piece('none').build();
  for (const n of ['floor', 'room-left', 'room-right', 'window']) entries.find((x) => x.name === n)!.build = () => blank();
  const wallE = entries.find((x) => x.name === 'back-wall')!;
  const orig = wallE.build;
  wallE.build = (o = {}) => orig({ ...o, width: SERVICE.x1 - SERVICE.x0, fade: { from: 100, to: 101, amount: 1 } });

  // ---- the house, as one more station view
  let house: MountedHouse | null = null;
  const houseStation: StationViewFactory = (ctx) => {
    // the things name classes the bench's materials do not have: they are drawn with their own materials, made once
    // on the bench's (contract.ts ThingMaterials); the stand-in boxes use only the bench's classes
    const mats = found.thingMaterials ? found.thingMaterials(ctx.materials, { tier: ctx.tier }) : null;
    const things = mats ? { realize: (p: Piece, o?: { castShadow?: boolean }) => realizeWith(p, mats, o ?? {}), setLit: (l: number) => mats.setLit(l) } : undefined;
    // the speed switches, each on unless the address turns it off (to measure what each buys): ?shadow=live,
    // ?lights=all, ?merge=0
    const speed = { shadow: q.get('shadow') === 'live' ? 'live' : 'static', lights: q.get('lights') === 'all' ? 'all' : 'views', merge: q.get('merge') !== '0' } as const;
    house = mountHouse(build, (p, o) => ctx.realize(p, o ?? {}), { reducedMotion, standInThings: found.things !== 'real', speed, ...(things ? { things } : {}) });
    ctx.scene.add(house.object);
    return {
      root: house.object,
      update: (frame) => {
        mats?.update(frame.time);
        frameUpdate();
      },
      dispose() {
        mats?.dispose();
      },
    };
  };
  const glue = benchGlue({
    canvas,
    tier: 'high',
    reducedMotion,
    seed: Number(q.get('seed') ?? 1),
    physics: earlyPhysics,
    room: true,
    stage: { preserveDrawingBuffer: reducedMotion || q.get('preserve') === '1', gpuTimer: q.get('timer') === '1', syncGpu: q.get('gpusync') === '1' },
    extraStations: [houseStation],
  });
  const ws = await startBench({ glue, root, canvas, reducedMotion, direct: true, manual: q.get('manual') === '1' });
  if (!ws || !house) throw new Error('world: the stage did not start');
  const H: MountedHouse = house;
  const stage = ws.stage;
  // the stage is a Tab stop in the bench's view only (elsewhere Tab goes round the page's own controls)
  const stageTab = canvas.tabIndex;
  const rig = stage.camera;
  const cam: PerspectiveCamera = rig.camera;
  const look = createLook(stage);
  // the bench's own opening view, as /dev/bench/ opens on it: its picture's view for this screen's shape, held (as the
  // loader adopts it, shell/loader.ts adoptView), not the rig's zoom-0 home
  const openBench = (): void => {
    const v = bandFor(BENCH_POSTERS.posters, aspect())?.view;
    if (!v) {
      rig.cutTo(rig.home());
      return;
    }
    rig.cutTo({ focus: v.focus, zoom: rig.zoomForDistance(v.distance) }, { hold: true });
  };

  // ---- the sky beyond the glass. The real sky paints its land in a worker for some seconds after load: until then its
  // dome shows the sky alone and the land fades in when painted (sky/index.ts); nothing waits for it but `__ready`,
  // which the stills wait on
  let presentation: Presentation = found.presentationFromUrl ? found.presentationFromUrl(location.search, DEFAULT_PRESENTATION) : { ...DEFAULT_PRESENTATION };
  if (!found.presentationFromUrl) {
    const hq = q.get('hour'), wq = q.get('weather');
    if (hq !== null && Number.isFinite(Number(hq))) presentation.hour = ((Number(hq) % 24) + 24) % 24;
    if (wq && (WEATHERS as readonly string[]).includes(wq)) presentation.weather = wq as Weather;
  }
  let outside: Outside | null = null;
  try {
    outside = found.createOutside({ renderer: stage.renderer, panes: H.panes, eye: H.eye, reducedMotion });
  } catch (e) {
    console.error('world: the sky failed; the stand-in instead', e);
  }
  let landReady = !outside;
  if (outside) {
    stage.scene.add(outside.object);
    // its worker and its pictures go with the page (not when the page is only put away, to come back as it was)
    const o = outside;
    const gone = (e: PageTransitionEvent): void => {
      if (e.persisted) return;
      removeEventListener('pagehide', gone);
      o.dispose();
    };
    addEventListener('pagehide', gone);
    H.setGlass(outside);
    outside.set(presentation);
    void outside.ready
      .catch((e) => console.error('world: the sky did not get ready', e))
      .finally(() => {
        landReady = true;
      });
  }
  let control: { readonly presentation: Presentation; set(p: Partial<Presentation>): void } | null = null;
  const setPresentation = (p: Presentation): void => {
    presentation = { ...p };
    if (control) control.set(presentation);
    else outside?.set(presentation);
    say();
  };
  if (found.mountSkyControl && outside) {
    try {
      // the sky's own control (its keys: [ ] the hour, W the weather); it sets the outside itself
      const o = outside;
      const c = found.mountSkyControl(document.getElementById('sky')!, { set: (p: Presentation) => {
        presentation = { ...p };
        o.set(p);
      } }, presentation) as typeof control;
      control = c;
    } catch (e) {
      console.error('world: the sky control failed', e);
    }
  } else {
    // the stand-in's control: [ and ] an hour earlier or later, W the next weather
    addEventListener('keydown', (e) => {
      if (!pageKey(e)) return;
      if (e.key === '[' || e.key === ']') setPresentation({ ...presentation, hour: (presentation.hour + (e.key === ']' ? 0.5 : -0.5) + 24) % 24 });
      else if (e.key === 'w' || e.key === 'W') setPresentation({ ...presentation, weather: WEATHERS[(WEATHERS.indexOf(presentation.weather) + 1) % WEATHERS.length]! });
    });
  }

  // ---- the sound: silent until its switch (or S) is pressed; it hears every pane and the fire, from the camera, and
  // keeps the bench's mute (M) by reading it. Its own audio context; gone with the page, as the sky's worker is
  const sound = createWorldSound(H.sound);
  const soundSwitch = hudOn ? mountSoundSwitch(document.getElementById('sound')!, sound, { key: 's', fixed: false }) : null;
  const soundGone = (e: PageTransitionEvent): void => {
    if (e.persisted) return;
    removeEventListener('pagehide', soundGone);
    soundSwitch?.destroy();
    sound.dispose();
  };
  addEventListener('pagehide', soundGone);

  // ---- the camera: the rig's in the bench's view, the house's elsewhere
  const rigUpdate = rig.update.bind(rig);
  const rigFocus = rig.focusDistance.bind(rig);
  const rigFov = cam.fov;
  let view: ViewId = 'bench';
  let trip: { tr: Travel; t: number; from: ViewId; to: ViewId } | null = null;
  let pose: Pose | null = null; // the house's camera this frame (null: the rig's)
  // a development look from anywhere (`__world.peek(pose)`, for close stills), held in place of the view's pose
  let peek: Pose | null = null;
  const lean = { x: 0, y: 0, gx: 0, gy: 0 };
  // looking round from where one stands (house/turn.ts): a drag on the veil, or the arrow keys, in a view of the house
  const head = new HeadTurn(turnLimits);
  let drag: { id: number; x: number; y: number } | null = null;
  const arrows = new Set<string>();
  // free roam (free.ts): the camera flown by the keys, anywhere in a box round the house; null when in a view
  let free: FreeState | null = null;
  const held = new Set<string>();
  const mods = { shift: false, alt: false };
  // which view's lights (and look) free roam uses: the nearest place's, cross-faded over FADE seconds as it changes
  let place: { a: ViewId; b: ViewId; k: number } = { a: 'room', b: 'room', k: 0 };
  const FADE = 1.2;
  // entering from a long lens (the bench's is 20 degrees), the lens opens to a flier's over a moment; any lens key
  // or pinch takes it over
  let lensGoal: number | null = null;
  const cursor = (): void => {
    veil.style.cursor = head.active || free ? (drag ? 'grabbing' : 'grab') : '';
  };
  const aspect = (): number => canvas.clientWidth / Math.max(1, canvas.clientHeight);
  /** The bench's own camera at home, as a pose (asked of the rig). */
  const benchHome = (): Pose => {
    const keep = pose;
    pose = null;
    openBench();
    rigUpdate(0);
    const p = cam.position.clone();
    const d = new Vector3();
    cam.getWorldDirection(d);
    const target = p.clone().addScaledVector(d, rigFocus());
    pose = keep;
    return { pos: [p.x, p.y, p.z], target: [target.x, target.y, target.z], fov: rigFov };
  };
  /** Where the camera is looking now (the head's turn and the lean included), as a pose. */
  const looking = (): Pose => {
    const p = here();
    if (!pose) return p;
    const d = new Vector3();
    cam.getWorldDirection(d);
    const dist = Math.hypot(p.target[0] - p.pos[0], p.target[1] - p.pos[1], p.target[2] - p.pos[2]);
    return { pos: p.pos, target: [p.pos[0] + d.x * dist, p.pos[1] + d.y * dist, p.pos[2] + d.z * dist], fov: p.fov };
  };
  /** Where the camera is now, as a pose. */
  const here = (): Pose => {
    if (pose) return pose;
    const d = new Vector3();
    cam.getWorldDirection(d);
    const t = cam.position.clone().addScaledVector(d, rigFocus());
    return { pos: [cam.position.x, cam.position.y, cam.position.z], target: [t.x, t.y, t.z], fov: cam.fov };
  };
  const tmpDir = new Vector3(), tmpRight = new Vector3();
  const up = new Vector3(0, 1, 0);
  rig.update = (dt: number): void => {
    if (!pose) {
      rigUpdate(dt);
      // the rig keeps its tight depth range for the bench; the land beyond the glass is far
      cam.far = 3000;
      cam.updateProjectionMatrix();
      return;
    }
    cam.up.set(0, 1, 0);
    cam.position.set(...pose.pos);
    // the lean: the aim turned a few degrees toward the pointer
    tmpDir.set(pose.target[0] - pose.pos[0], pose.target[1] - pose.pos[1], pose.target[2] - pose.pos[2]);
    const dist = tmpDir.length();
    tmpDir.normalize();
    // and the head turned round from it (degrees: yaw + left, pitch + up)
    const yawDeg = -lean.x * LEAN.yaw + head.yaw, pitchDeg = -lean.y * LEAN.pitch + head.pitch;
    if (yawDeg !== 0 || pitchDeg !== 0) {
      tmpDir.applyAxisAngle(up, (yawDeg * Math.PI) / 180);
      tmpRight.crossVectors(tmpDir, up).normalize();
      tmpDir.applyAxisAngle(tmpRight, (pitchDeg * Math.PI) / 180);
    }
    cam.lookAt(pose.pos[0] + tmpDir.x * dist, pose.pos[1] + tmpDir.y * dist, pose.pos[2] + tmpDir.z * dist);
    cam.fov = pose.fov;
    cam.aspect = aspect();
    // (free roam may put the lens a hand's width from a thing)
    cam.near = free ? FREE.near : 0.5;
    cam.far = 3000;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  };
  rig.focusDistance = (): number => (pose ? Math.hypot(pose.target[0] - pose.pos[0], pose.target[1] - pose.pos[1], pose.target[2] - pose.pos[2]) : rigFocus());

  // ---- the frame: the travel, the lean, the sky, the rooms' light, the look
  let skyNow: SkyState = standInSky(presentation, 0);
  let tSky = 0;
  const hemiSky = new Color(), hemiGround = new Color();
  const facing = new Vector3();
  let benchLevel = -1;
  // come back from the back-forward cache (the sky and the sound kept): the bench heard as the view shown says, again,
  // on the next frame, whatever a mixer rebuilt meanwhile was told
  addEventListener('pageshow', (e) => {
    if (e.persisted) benchLevel = -1;
  });
  // the presentation runs on the wall clock, not on the simulation's clamped steps (a travel takes the seconds it
  // says); capped, so a tab come back from the background does not jump
  let lastWall = -1;
  function frameUpdate(): void {
    const nowWall = performance.now();
    const dt = lastWall < 0 ? 1 / 60 : Math.min(0.1, Math.max(0, (nowWall - lastWall) / 1000));
    lastWall = nowWall;
    tSky += dt;
    // the travel
    let lookA: ViewId = view, lookB: ViewId = view, lookK = 0;
    if (free) {
      const input = inputOf(held, mods);
      if (input.lens) lensGoal = null;
      free = freeStep(free, input, dt);
      if (lensGoal !== null) {
        free = { ...free, fov: free.fov + (lensGoal - free.fov) * (1 - Math.exp(-4 * dt)) };
        if (Math.abs(lensGoal - free.fov) < 0.05) lensGoal = null;
      }
      pose = toPose(free);
      // the lights and the look: the nearest place's, cross-faded as travel does when it changes (the count of lights
      // never changes; a place nearer by less than a margin does not take over, so a boundary does not flicker)
      const want = nearestPlace(free.pos, place.k === 0 ? place.a : place.b);
      if (place.k === 0 && want !== place.a) place.b = want;
      if (place.a !== place.b) {
        // toward b, or back toward a if it is a again that is wanted; on arrival the fade is over
        place.k = Math.min(1, Math.max(0, place.k + (want === place.a ? -dt : dt) / FADE));
        if (place.k >= 1) place = { a: place.b, b: place.b, k: 0 };
        else if (place.k <= 0) place = { a: place.a, b: place.a, k: 0 };
      }
      lookA = place.a;
      lookB = place.b;
      lookK = smoother(place.k);
      freeAddress(nowWall);
    } else if (trip) {
      trip.t += dt;
      const k = Math.min(1, trip.t / trip.tr.duration);
      pose = trip.tr.at(k);
      lookA = trip.from;
      lookB = trip.to;
      lookK = smoother(k);
      if (k >= 1) arrive(trip.to);
    } else if (view !== 'bench') pose = peek ?? poseFor(view, aspect());
    // the lean, eased; none under reduced motion, none in the bench's view
    const ease = 1 - Math.exp(-3.5 * Math.min(0.1, dt));
    const on = !reducedMotion && view !== 'bench' && !trip && !drag && !free;
    lean.x += ((on ? lean.gx : 0) - lean.x) * ease;
    lean.y += ((on ? lean.gy : 0) - lean.y) * ease;
    // the head: the arrow keys held turn it; it eases to where the drag or the keys left it
    if (head.active && arrows.size) {
      const a = TURN_KEYS * dt;
      head.by((arrows.has('ArrowLeft') ? a : 0) - (arrows.has('ArrowRight') ? a : 0), (arrows.has('ArrowUp') ? a : 0) - (arrows.has('ArrowDown') ? a : 0));
    }
    head.update(dt);
    // the sky and the rooms
    skyNow = outside ? outside.update(dt, cam) : standInSky(presentation, tSky);
    const share = (v: ViewId): number => (v === 'bench' ? 0 : 1);
    const w = share(lookA) + (share(lookB) - share(lookA)) * lookK;
    H.setShare(w);
    H.setViews(lookA, lookB, lookK);
    H.light(skyNow, dt);
    // the listener is the camera (as it travels, the rain grows toward the glass and the fire toward the hearth)
    cam.getWorldDirection(facing);
    sound.update(dt, skyNow, [cam.position.x, cam.position.y, cam.position.z], [facing.x, facing.y, facing.z]);
    // the bench's own sounds follow where one stands (full at the bench, faint from the rail, none beyond), eased
    // along the travel; the bench's mixer glides to each new level
    // (in free roam by how far one is from the bench and from where its view stands: full there, faint from the rail,
    // nothing from the far rooms)
    const heard = free ? benchHeardAt([cam.position.x, cam.position.y, cam.position.z]) : benchHeard(lookA, lookB, lookK);
    if (Math.abs(heard - benchLevel) > 1e-3 || (heard === 0 && benchLevel !== 0)) Mixer.setHeard((benchLevel = heard));
    const amb = H.lights.ambient(skyNow, hemiSky, hemiGround);
    look.apply(lookA, lookB, lookK, w, amb);
    // the post chain's room fall-off and its teal shadows belong to the bench alone (off wherever the house shows)
    const benchOnly = view === 'bench' && !trip && !free;
    stage.passes.fog = benchOnly && q.get('fog') === '1';
    stage.passes.shadowTint = benchOnly && q.get('tint') !== '0';
  }

  function arrive(to: ViewId): void {
    trip = null;
    view = to;
    // at rest in a view of the house the head may turn, from the view's own pose; in the bench's it may not
    head.enter(to);
    drag = null;
    cursor();
    canvas.tabIndex = to === 'bench' ? stageTab : -1;
    if (to === 'bench') {
      pose = null;
      cam.fov = rigFov;
      cam.updateProjectionMatrix();
      openBench();
      look.restore();
    } else pose = poseFor(to, aspect());
    veil.style.display = to === 'bench' ? 'none' : 'block';
    for (const b of nav.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset['view'] === to));
    const u = new URL(location.href);
    u.searchParams.set('view', to);
    u.searchParams.delete('free');
    history.replaceState(null, '', u);
    say();
  }

  function go(to: ViewId, how: How = reducedMotion ? 'dissolve' : 'travel'): void {
    peek = null;
    if (to === view && !trip && !free) return;
    // whatever the bench holds is let go before the camera leaves it (the canvas has the pointer captured)
    if (!trip && !free) releaseOnLeave(view, to, ws!.gestures, ws!.input, performance.now());
    // from mid-flight: from whichever end of the flight the camera is nearer; from free roam, from the place it is in
    const fromId: ViewId = free ? (place.k < 0.5 ? place.a : place.b) : trip ? (trip.t / trip.tr.duration < 0.5 ? trip.from : trip.to) : view;
    // from where the camera is really looking (the head turned, the lean), which then let go: no jump
    const from = looking();
    if (free) {
      leaveFree();
      // a travel from wherever free roam left the camera, unless its path would go through the house: then a dissolve
      if (how === 'travel') {
        const dest = to === 'bench' ? benchHome() : poseFor(to, aspect());
        if (!travel(from, fromId, dest, to).samples(240).every((p) => clear(p, 0.3))) how = 'dissolve';
      }
    }
    head.leave();
    lean.x = lean.y = 0;
    drag = null;
    arrows.clear();
    cursor();
    if (to !== 'bench') {
      // the keys go back to the page as the bench is left (its focus on the stage goes with them)
      canvas.tabIndex = -1;
      if (document.activeElement === canvas) canvas.blur();
    }
    if (how === 'travel') {
      const dest = to === 'bench' ? benchHome() : poseFor(to, aspect());
      trip = { tr: travel(from, fromId, dest, to), t: 0, from: fromId, to };
      // while travelling the pointer touches nothing
      veil.style.display = 'block';
      return;
    }
    if (how === 'dissolve') {
      // the picture now, held over the stage, fading as the new view shows under it
      const g = fade.getContext('2d');
      if (g) {
        fade.width = canvas.width;
        fade.height = canvas.height;
        g.drawImage(canvas, 0, 0);
        fade.style.transition = 'none';
        fade.style.opacity = '1';
        requestAnimationFrame(() => {
          fade.style.transition = 'opacity 0.6s ease';
          fade.style.opacity = '0';
        });
      }
    }
    arrive(to);
  }

  function stopDrag(): void {
    drag = null;
    cursor();
  }

  // ---- free roam: from wherever the camera is now, in any view (or from a pose the address carries)
  const freeButton = nav.querySelector<HTMLButtonElement>('button[data-free]');
  let freeWritten = '', freeWrittenAt = 0;
  function enterFree(at: FreePose | null = null): void {
    if (free && !at) return;
    peek = null;
    // the place whose lights are on now (mid-flight: the nearer end)
    const placeNow: ViewId = free ? place.a : trip ? (trip.t / trip.tr.duration < 0.5 ? trip.from : trip.to) : view;
    // the bench lets go of what it holds as the camera leaves it (as any view does)
    if (!free && !trip) releaseOnLeave(view, 'free', ws!.gestures, ws!.input, performance.now());
    const start = at ? { ...at, vel: [0, 0, 0] as [number, number, number], speed: free?.speed ?? FREE.speed.start } : fromPose(looking());
    trip = null;
    head.leave();
    lean.x = lean.y = 0;
    drag = null;
    arrows.clear();
    held.clear();
    canvas.tabIndex = -1;
    if (document.activeElement === canvas) canvas.blur();
    free = start;
    lensGoal = at ? null : Math.max(start.fov, 50);
    place = { a: placeNow, b: placeNow, k: 0 };
    pose = toPose(free);
    veil.style.display = 'block';
    for (const b of nav.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === freeButton));
    cursor();
    freeAddress(performance.now(), true);
    say();
  }
  function leaveFree(): void {
    free = null;
    held.clear();
    freeButton?.setAttribute('aria-pressed', 'false');
    cursor();
  }
  /** The address carries the pose (a reload comes back to it): written when it has changed, a few times a second. */
  function freeAddress(now: number, force = false): void {
    if (!free || (!force && now - freeWrittenAt < 400)) return;
    const text = encode(free);
    if (text === freeWritten && !force) return;
    freeWritten = text;
    freeWrittenAt = now;
    // (its commas kept plain, so the address reads as the pose)
    const q2 = new URLSearchParams(location.search);
    q2.delete('free');
    const rest = q2.toString();
    history.replaceState(null, '', `${location.pathname}?${rest ? `${rest}&` : ''}free=${text}${location.hash}`);
  }

  // ---- input: keys 1 to 5, the buttons, the pointer's lean; the bench's keys held back outside its view
  const BENCH_KEYS = new Set(['Tab', 'Enter', ' ', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '_', 'u', 'U']);
  /** Would the bench take this key (input/dom.ts: its target the canvas or the page itself; Tab only on the canvas)? */
  const onStage = (t: EventTarget | null): boolean => !t || t === canvas || t === document.body || t === document.documentElement;
  const benchTakes = (e: KeyboardEvent): boolean => onStage(e.target) && (e.key !== 'Tab' || e.target === canvas) && BENCH_KEYS.has(e.key);
  addEventListener(
    'keydown',
    (e) => {
      // a key typed into a field, or one something else took, is never the page's (nor the bench's to be held back)
      if (e.defaultPrevented || editable(e.target)) return;
      const i = Number(e.key);
      if (Number.isInteger(i) && i >= 1 && i <= VIEWS.length && pageKey(e)) {
        e.preventDefault();
        go(VIEWS[i - 1]!);
        return;
      }
      // 6: free roam, or back to the view it was entered from
      if (e.key === '6' && pageKey(e)) {
        e.preventDefault();
        if (free) go(view);
        else enterFree();
        return;
      }
      // free roam's keys, held while down: from the page itself, and from a focused button those it has no use for (the
      // letters, - and =; never Space, Enter or the arrows); a field, the slider and the select keep all theirs. The
      // page's own W (weather) and S (sound) are among them, so those do not fire here (their buttons still do)
      const buttonKey = e.target instanceof HTMLButtonElement && FREE_CODES.has(e.code) && !/^(Space|Arrow)/.test(e.code);
      if (free && (onStage(e.target) || buttonKey) && !e.ctrlKey && !e.metaKey && FREE_CODES.has(e.code)) {
        held.add(e.code);
        mods.shift = e.shiftKey;
        mods.alt = e.altKey;
        e.preventDefault();
        return;
      }
      // outside the bench's view its keys are held back where it would take them; a focused control keeps its own
      if ((view !== 'bench' || trip || free) && benchTakes(e)) {
        // the arrows turn the head in a view of the house (held: they turn it on)
        if (head.active && e.key.startsWith('Arrow') && pageKey(e)) arrows.add(e.key);
        e.preventDefault();
      }
    },
    { capture: true },
  );
  addEventListener('keyup', (e) => {
    arrows.delete(e.key);
    held.delete(e.code);
    mods.shift = e.shiftKey;
    mods.alt = e.altKey;
  });
  addEventListener('blur', () => {
    arrows.clear();
    held.clear();
    mods.shift = mods.alt = false;
  });
  for (const b of nav.querySelectorAll('button'))
    b.addEventListener('click', (e) => {
      if (!isView(b.dataset['view'] ?? null)) return;
      go(b.dataset['view'] as ViewId);
      // pressed by a pointer, the button gives the keys back to the page (the arrows look round); by a key, it keeps them
      if (e.detail > 0) b.blur();
    });
  freeButton?.addEventListener('click', (e) => {
    if (free) go(view);
    else enterFree();
    if (e.detail > 0) freeButton.blur();
  });
  addEventListener('pointermove', (e) => {
    // a mouse that moves with its button up has let go, wherever the up went (another window, a lost capture)
    if (drag && e.pointerId === drag.id && e.pointerType === 'mouse' && (e.buttons & 1) === 0) stopDrag();
    // (the lean follows a mouse, never a finger)
    if (e.pointerType === 'touch') return;
    lean.gx = Math.max(-1, Math.min(1, (e.clientX / Math.max(1, innerWidth)) * 2 - 1));
    lean.gy = Math.max(-1, Math.min(1, (e.clientY / Math.max(1, innerHeight)) * 2 - 1));
  });
  // the drag: on the veil only (so one that starts on a control never turns the head); the picture follows the
  // pointer, about a degree of the lens for each degree of the screen; one pointer at a time
  veil.addEventListener('pointerdown', (e) => {
    if ((!head.active && !free) || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    veil.setPointerCapture(e.pointerId);
    cursor();
  });
  veil.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    // the button is up (its up went elsewhere): the drag is over, and this move turns nothing
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) return stopDrag();
    const k = cam.fov / Math.max(1, innerHeight);
    if (free) free = freeLook(free, (e.clientX - drag.x) * k, (e.clientY - drag.y) * k);
    else head.by((e.clientX - drag.x) * k, (e.clientY - drag.y) * k);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  const endDrag = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.id) return;
    stopDrag();
  };
  veil.addEventListener('pointerup', endDrag);
  veil.addEventListener('pointercancel', endDrag);
  veil.addEventListener('lostpointercapture', endDrag);
  addEventListener('blur', () => drag && stopDrag());
  veil.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (!free) return;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
      // a trackpad's pinch (the wheel with ctrl) the lens; the wheel or two fingers the speed
      if (e.ctrlKey) lensGoal = null;
      free = e.ctrlKey ? lensBy(free, Math.exp(-dy * 0.01)) : wheelSpeed(free, dy);
    },
    { passive: false },
  );

  // ---- frame times (rAF intervals; with ?gpusync=1 and an unthrottled browser they are the frame's cost)
  const times: number[] = [];
  let last = performance.now();
  const tick = (now: number): void => {
    times.push(now - last);
    if (times.length > 2000) times.splice(0, times.length - 2000);
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  function say(): void {
    if (!hudOn) return;
    const s = stage.stats();
    const recent = times.slice(-120).sort((a, b) => a - b);
    const med = recent[Math.floor(recent.length / 2)] ?? 0;
    const f = free;
    hud.textContent =
      (f
        ? `free · ${f.pos.map((v) => v.toFixed(1)).join(', ')} · yaw ${f.yaw.toFixed(0)} pitch ${f.pitch.toFixed(0)} · lens ${f.fov.toFixed(0)} · ${f.speed.toFixed(1)}/s · lights ${place.a}${place.a !== place.b ? ` → ${place.b}` : ''} · ${presentation.hour.toFixed(2)}h ${presentation.weather} · dark ${skyNow.dark.toFixed(2)}\n`
        : `${view}${trip ? ` → ${trip.to}` : ''} · ${presentation.hour.toFixed(2)}h ${presentation.weather} · dark ${skyNow.dark.toFixed(2)}\n`) +
      `sky: ${found.sky} · things: ${found.things}${found.missing.length && found.things === 'mixed' ? ` (${found.missing.length} stand-ins)` : ''}\n` +
      `${s.scene.calls} draws · ${(s.scene.triangles / 1e6).toFixed(2)} M tris · ${med.toFixed(1)} ms/frame · house ${Math.round(tBuild)} ms\n` +
      (f
        ? `W A S D move · Q E down, up · Shift faster · Alt slower · drag or arrows: look · wheel: speed · - = lens · [ ] hour · 1 to 5 a view · 6 back`
        : `1 room · 2 bench · 3 vibe · 4 relax · 5 loft · 6 free · drag or arrows: look round · [ ] hour · W weather · S sound`);
  }
  setInterval(say, 500);

  // ---- open on a view (?view=, default the room's)
  const first = isView(q.get('view')) ? (q.get('view') as ViewId) : 'room';
  openBench();
  if (first !== 'bench') arrive(first);
  else arrive('bench');
  // (?free=x,y,z,yaw,pitch,fov: free roam at that pose, as its address was copied)
  const freeAt = decode(q.get('free'));
  if (freeAt) enterFree(freeAt);
  await stage.compileObject(stage.scene);
  // the picture, once its first frame at the view is drawn: it fades in, and the controls with it
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('up')));
  // measurement probes (what the rest of a frame costs): ?probe=nohouse hides the house (its lights stay, at the
  // same count), ?probe=nosky the outside and the glass
  const probe = q.get('probe');
  if (probe === 'nohouse') for (const c of H.object.children) if (c !== H.lights.root) c.visible = false;
  if (probe === 'nosky' && outside) {
    outside.object.visible = false;
    // (the glass: what setGlass gave the sky's material, drawn second)
    H.object.traverse((x) => {
      if ((x as { isMesh?: boolean }).isMesh && x.renderOrder === 2) x.visible = false;
    });
  }

  const w = window as unknown as { __world: unknown; __ready: boolean };
  w.__world = {
    ws,
    house: H,
    go: (v: ViewId, how?: How) => go(v, how),
    view: () => view,
    travelling: () => trip !== null,
    presentation: () => ({ ...presentation }),
    set: (p: Partial<Presentation>) => setPresentation({ ...presentation, ...p }),
    sky: () => skyNow,
    found: () => ({ sky: found.sky, things: found.things, missing: [...found.missing] }),
    stats: () => ({ stage: stage.stats(), house: H.stats, build: Math.round(tBuild) }),
    frames: (n = 300) => times.slice(-n),
    camera: () => ({ pos: cam.position.toArray(), fov: cam.fov }),
    head: () => ({ yaw: head.yaw, pitch: head.pitch, active: head.active }),
    free: () => (free ? { pos: [...free.pos], yaw: free.yaw, pitch: free.pitch, fov: free.fov, speed: free.speed, place: { ...place } } : null),
    enterFree: (p?: FreePose) => enterFree(p ?? null),
    turn: (yaw: number, pitch: number) => head.by(yaw, pitch),
    peek: (p: Pose | null) => {
      peek = p;
    },
    sound,
    benchHeard: () => benchLevel,
    // (the bench's mixers' masters now, for checking that they follow)
    benchMasters: () => [...(Mixer as unknown as { live: Set<Mixer> }).live].map((m) => m.master.gain.value),
    covered: coveredControls,
  };
  // (every control must be pressable: the console says if one is covered)
  watchControls();
  // a few frames so the first picture is the settled one, and the land painted (or failed)
  const t1 = performance.now();
  const readyWhen = (): void => {
    if (landReady && performance.now() - t1 > 600) {
      // the land's fade-in (0.6 s) and a few frames more
      setTimeout(() => (w.__ready = true), outside ? 900 : 0);
      return;
    }
    setTimeout(readyWhen, 100);
  };
  readyWhen();
}
