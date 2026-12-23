// Sunset Kart Grand Prix: every tuning number, racer and item in one place.
// The playfield is a fixed 1280x720 logical canvas; CSS scales it to the window.
export const VIEW = { width: 1280, height: 720 };
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per red/white rumble stripe
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // 1 / tan(field-of-view / 2)
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const DRAW_DIST = 96;         // segments drawn ahead
export const FOG_DENSITY = 2.4;
export const TOTAL_LAPS = 3;
export const MAX_SPEED = 7200;
export const BOOST_SPEED = 9800;
export const OFFROAD_SPEED = 2600;
export const ACCEL = 3600;
export const BRAKE = -8200;
export const DECEL = -1400;
export const CENTRIFUGAL = 0.30;
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// Original racers: name, kart paint, helmet, and AI pace (player is index 0).
export const RACERS = [
  { name: 'YOU',  paint: '#ffb400', trim: '#26324d', helmet: '#fff3d6', pace: 1.00 },
  { name: 'PIP',  paint: '#ef476f', trim: '#5b1830', helmet: '#ffe3ec', pace: 0.900 },
  { name: 'NOVA', paint: '#7b61ff', trim: '#2c1e63', helmet: '#e6e0ff', pace: 0.880 },
  { name: 'BRAM', paint: '#06d6a0', trim: '#064e3b', helmet: '#d9fff2', pace: 0.920 },
  { name: 'ZOLA', paint: '#118ab2', trim: '#073b4c', helmet: '#dcf4ff', pace: 0.870 },
  { name: 'MILO', paint: '#f3722c', trim: '#5f2708', helmet: '#ffe8d6', pace: 0.905 },
  { name: 'FERN', paint: '#43aa8b', trim: '#173f35', helmet: '#e2f5ec', pace: 0.890 },
  { name: 'KIKI', paint: '#f15bb5', trim: '#5c1049', helmet: '#ffe0f1', pace: 0.925 },
];

// Pickup items. `weight(position)` makes comebacks real: trailing racers draw
// the strong tools, the leader mostly draws defence.
export const ITEMS = {
  pepper:  { label: 'TURBO PEPPER', icon: '🌶', blurb: 'instant boost' },
  shield:  { label: 'BUBBLE SHIELD', icon: '🫧', blurb: 'blocks one hit' },
  peel:    { label: 'SLICK PEEL', icon: '🍌', blurb: 'dropped behind you' },
  sprocket:{ label: 'SEEKER SPROCKET', icon: '⚙', blurb: 'spins the kart ahead' },
  starfruit:{ label: 'STARFRUIT SURGE', icon: '⭐', blurb: 'fast + untouchable' },
};
export function itemWeights(position) {
  // Guard against a stale/NaN standing: clamp to the 8-kart grid.
  position = Number.isFinite(position) ? Math.min(8, Math.max(1, Math.round(position))) : 8;
  if (position <= 2) return [['shield', 4], ['peel', 4], ['pepper', 2], ['sprocket', 1]];
  if (position <= 5) return [['pepper', 4], ['sprocket', 3], ['shield', 2], ['peel', 2], ['starfruit', 1]];
  return [['starfruit', 3], ['pepper', 4], ['sprocket', 3], ['shield', 1]];
}
export const BEST_KEY = 'sunset-kart.best-time';
