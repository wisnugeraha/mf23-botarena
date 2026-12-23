// The Sunset Coast circuit: a closed loop of road segments with curves, hills,
// scenery, item-box rows, boost pads and one paved shortcut shoulder.
import { SEG_LEN, RUMBLE, CAM_DEPTH, ROAD_W } from './config.js';

const LENGTH = { none: 0, short: 9, medium: 15, long: 22 };
const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 5, medium: 10, high: 16 };

function lastY(segments) { return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y; }
function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n, curve, sprites: [], shortcut: false, pad: 0, startLine: false,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    color: Math.floor(n / RUMBLE) % 2,
    fog: 0, clip: 0, looped: false,
  });
}
function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments), endY = startY + y * SEG_LEN, total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}
const straight = (s, n = LENGTH.medium) => addRoad(s, n, n, n, CURVE.none, HILL.none);
const hill = (s, n, h) => addRoad(s, n, n, n, CURVE.none, h);
const curveRoad = (s, n, c, h = 0) => addRoad(s, n, n, n, c, h);
const sCurves = (s) => {
  addRoad(s, LENGTH.short, LENGTH.short, LENGTH.short, -CURVE.easy, HILL.low);
  addRoad(s, LENGTH.short, LENGTH.short, LENGTH.short, CURVE.medium, HILL.medium);
  addRoad(s, LENGTH.short, LENGTH.short, LENGTH.short, CURVE.easy, -HILL.low);
  addRoad(s, LENGTH.short, LENGTH.short, LENGTH.short, -CURVE.medium, HILL.medium);
  addRoad(s, LENGTH.short, LENGTH.short, LENGTH.short, -CURVE.easy, -HILL.medium);
};

// Deterministic scenery so every visit (and every screenshot) shows the same coast.
function scatterScenery(segments) {
  let seed = 20261223;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const kinds = ['palm', 'palm', 'pine', 'rock', 'lamp', 'house', 'pine', 'palm'];
  for (let i = 8; i < segments.length; i++) {
    const seg = segments[i];
    if (i % 3 === 0) seg.sprites.push({ type: kinds[Math.floor(rnd() * kinds.length)], offset: -(1.7 + rnd() * 2.6) });
    if (i % 4 === 1) seg.sprites.push({ type: kinds[Math.floor(rnd() * kinds.length)], offset: 1.8 + rnd() * 2.8 });
    if (i % 37 === 0) seg.sprites.push({ type: 'billboard', offset: i % 74 === 0 ? -2.5 : 2.5, text: ['SUNSET GP', 'DRIFT!', 'TURBO →', 'LAP IT UP', 'COAST COLA'][Math.floor(i / 37) % 5] });
    if (i % 53 === 0) seg.sprites.push({ type: 'cone', offset: -1.25 });
    if (i % 53 === 26) seg.sprites.push({ type: 'cone', offset: 1.25 });
  }
  // Start/finish dressing: grandstands either side of the line.
  for (let i = 0; i < 7; i++) {
    segments[i].sprites.push({ type: 'grandstand', offset: -2.7 });
    segments[i].sprites.push({ type: 'grandstand', offset: 2.7 });
  }
}

export function buildTrack() {
  const segments = [];
  straight(segments, LENGTH.long);                    // start/finish straight
  curveRoad(segments, LENGTH.medium, CURVE.easy, HILL.low);
  sCurves(segments);
  curveRoad(segments, LENGTH.long, CURVE.medium, HILL.medium);
  hill(segments, LENGTH.medium, HILL.high);
  curveRoad(segments, LENGTH.medium, -CURVE.hard, -HILL.low);   // the hairpin: drift it
  straight(segments, LENGTH.short);
  curveRoad(segments, LENGTH.long, -CURVE.easy, -HILL.medium);
  sCurves(segments);
  curveRoad(segments, LENGTH.medium, CURVE.hard, HILL.low);
  hill(segments, LENGTH.short, -HILL.high);
  curveRoad(segments, LENGTH.long, -CURVE.medium, 0);
  // Close the loop smoothly back to the start height.
  const dy = -lastY(segments) / SEG_LEN;
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, dy);

  const trackLength = segments.length * SEG_LEN;
  // Item-box rows: three lanes, spaced around the lap, first row just past the grid.
  const boxes = [];
  for (let i = 30; i < segments.length - 6; i += 38) {
    for (const lane of [-0.55, 0, 0.55]) boxes.push({ z: i * SEG_LEN, x: lane, taken: 0, id: boxes.length });
  }
  // Boost pads reward the racing line through two fast corners.
  for (const at of [0.30, 0.315, 0.66, 0.675]) {
    const seg = segments[Math.floor(segments.length * at)];
    if (seg) seg.pad = at < 0.5 ? -0.45 : 0.45;
  }
  // The Shell Shortcut: a paved right shoulder across the infield bend. Grass
  // slows you to a crawl everywhere else; this shell-pink lane does not, and
  // the signposted entry is easy to miss at full speed.
  const shortStart = Math.floor(segments.length * 0.545);
  for (let i = shortStart; i < shortStart + 34; i++) segments[i % segments.length].shortcut = true;
  segments[shortStart].sprites.push({ type: 'sign', offset: 1.45, text: 'SHORTCUT →' });
  segments[shortStart + 10].sprites.push({ type: 'sign', offset: 1.45, text: 'SHELL LANE' });
  // Checkered start line on the first segments.
  for (let i = 0; i < 2; i++) segments[i].startLine = true;
  scatterScenery(segments);
  return { segments, trackLength, boxes, shortcutStart: shortStart * SEG_LEN };
}

export function findSegment(segments, z) {
  const n = segments.length;
  return segments[Math.floor(z / SEG_LEN) % n < 0 ? (Math.floor(z / SEG_LEN) % n + n) % n : Math.floor(z / SEG_LEN) % n];
}
export function wrapZ(z, trackLength) { return ((z % trackLength) + trackLength) % trackLength; }
// Signed shortest distance from a to b around the loop.
export function loopDelta(a, b, trackLength) {
  let d = wrapZ(b - a, trackLength);
  if (d > trackLength / 2) d -= trackLength;
  return d;
}
export function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + (p.screen.scale * p.camera.x * width) / 2);
  p.screen.y = Math.round(height / 2 - (p.screen.scale * p.camera.y * height) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_W * width) / 2);
}
