// Bot interface: a bot is a plain function bid(visibleState) -> integer bid | null (pass).
// visibleState = { order:{index,size,ceiling}, ownCapacity, ownScore, ordersLeft, seat, leg, seed }
// A bot never sees the opponent's bid or capacity: bids are sealed until both are in.
export const COST_PER_UNIT = 3;
export const START_CAPACITY = 24;
export const ORDERS_PER_DUEL = 30;
export const SEAT_PRIORITY = 0; // fixed: seat 0 wins equal valid bids, shown in the UI

export function defineBot({ id, name, version = 'v1', blurb, bid }) {
  if (!id || typeof bid !== 'function') throw new Error('defineBot needs an id and a bid(state) function');
  return Object.freeze({ id, name, version, blurb, bid });
}
export function orderCost(order) { return COST_PER_UNIT * order.size; }
// Returns {valid, reason}. Valid: integer, above cost, at/below ceiling, enough capacity.
export function validateBid(rawBid, order, ownCapacity) {
  if (rawBid === null || rawBid === undefined) return { valid: false, bid: null, reason: 'passed' };
  if (!Number.isInteger(rawBid)) return { valid: false, bid: rawBid, reason: 'not an integer' };
  if (ownCapacity < order.size) return { valid: false, bid: rawBid, reason: `needs ${order.size} capacity, only ${ownCapacity} left` };
  if (rawBid <= orderCost(order)) return { valid: false, bid: rawBid, reason: `at/below cost ${orderCost(order)}` };
  if (rawBid > order.ceiling) return { valid: false, bid: rawBid, reason: `above ceiling ${order.ceiling}` };
  return { valid: true, bid: rawBid, reason: 'valid' };
}
export function clampBid(wanted, order, ownCapacity) {
  if (!Number.isFinite(wanted)) return null; // NaN/Infinity from a bot formula means pass, never a NaN bid
  if (ownCapacity < order.size) return null;
  const lo = orderCost(order) + 1;
  if (lo > order.ceiling) return null; // no bid above cost exists: order can go to nobody
  return Math.max(lo, Math.min(order.ceiling, Math.round(wanted)));
}
