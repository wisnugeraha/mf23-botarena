// Reference bots: six deterministic strategies shipped with BotArena.
import { defineBot, clampBid, orderCost } from './bot-interface.js';

function seededUnit(seed, leg, index, seat) { // deterministic pseudo-random in [0,1)
  let h = (seed >>> 0) ^ Math.imul(leg + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b) ^ Math.imul(seat + 3, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f); h ^= h >>> 13;
  return ((h >>> 0) % 100000) / 100000;
}
const headroom = (s) => s.order.ceiling - orderCost(s.order);

export const sprintBot = defineBot({ id: 'sprint', name: 'Sprint', blurb: 'Bids cost+1 to win volume; skips orders with no headroom.',
  bid: (s) => headroom(s) >= 1 ? clampBid(orderCost(s.order) + 1, s.order, s.ownCapacity) : null });
export const margeBot = defineBot({ id: 'marge', name: 'Marge', blurb: 'Bids for margin: keeps ~65% of the headroom, passes on thin orders.',
  bid: (s) => headroom(s) >= 4 ? clampBid(orderCost(s.order) + Math.ceil(headroom(s) * 0.65), s.order, s.ownCapacity) : null });
export const taktikV1Bot = defineBot({ id: 'taktik-v1', name: 'Taktik', version: 'v1', blurb: 'Adapts to capacity per order left; bids keener when capacity is plentiful.',
  bid: (s) => { const ratio = s.ownCapacity / Math.max(1, s.ordersLeft); const share = ratio > 1.4 ? 0.25 : ratio > 0.8 ? 0.45 : 0.7;
    return headroom(s) >= 2 ? clampBid(orderCost(s.order) + Math.ceil(headroom(s) * share), s.order, s.ownCapacity) : null; } });
export const taktikV2Bot = defineBot({ id: 'taktik-v2', name: 'Taktik', version: 'v2', blurb: 'v2: protects scarce capacity for rich orders, bids for real margin, spends leftovers late.',
  bid: (s) => { const fat = headroom(s) / s.order.size; const late = s.ordersLeft <= 6;
    if (!late && fat < 1.5) return null; // save room for better orders: capacity is the scarce resource
    const share = late && s.ownCapacity > s.ordersLeft * 2 ? 0.3 : 0.72;
    return headroom(s) >= 1 ? clampBid(orderCost(s.order) + Math.ceil(headroom(s) * share), s.order, s.ownCapacity) : null; } });
export const zufallFixBot = defineBot({ id: 'zufall-fix', name: 'Zufall-fix', blurb: 'Seeded pseudo-random bid inside the valid range; same seed, same bids.',
  bid: (s) => headroom(s) >= 1 ? clampBid(orderCost(s.order) + 1 + Math.floor(seededUnit(s.seed, s.leg, s.order.index, s.seat) * headroom(s)), s.order, s.ownCapacity) : null });
export const kapitanBot = defineBot({ id: 'kapitaen', name: 'Kapitän', blurb: 'Capacity captain: only takes small, rich orders until the final stretch.',
  bid: (s) => { const rich = headroom(s) >= s.order.size * 2;
    if (!rich && s.ordersLeft > 5) return null;
    return clampBid(orderCost(s.order) + Math.ceil(headroom(s) * 0.35), s.order, s.ownCapacity); } });

export const BOT_REGISTRY = [sprintBot, margeBot, taktikV1Bot, taktikV2Bot, zufallFixBot, kapitanBot];
export const botById = (id) => BOT_REGISTRY.find((b) => b.id === id) || BOT_REGISTRY[0];
export const botLabel = (b) => `${b.name} ${b.version}`;
