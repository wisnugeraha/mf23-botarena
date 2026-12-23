// Duel engine: sealed-bid delivery orders, played twice with seats swapped.
// 30 orders (size 1-5, ceiling 8-28), 24 capacity per bot per playing, cost 3/unit,
// lowest valid bid wins, seat 0 wins ties, winner earns bid - cost. No valid bid: nobody.
import { COST_PER_UNIT, START_CAPACITY, ORDERS_PER_DUEL, SEAT_PRIORITY, orderCost, validateBid } from './bot-interface.js';

export function hashSeed(seed) { // string|number -> uint32, stable across runs
  const text = String(seed); let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(uintSeed) {
  let a = uintSeed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function generateOrders(seed) {
  const rand = mulberry32(hashSeed(seed));
  return Array.from({ length: ORDERS_PER_DUEL }, (_, index) => ({
    index, size: 1 + Math.floor(rand() * 5), ceiling: 8 + Math.floor(rand() * 21),
  }));
}
export function explainOrder(entry, names) {
  const [a, b] = entry.seats;
  if (!a.valid && !b.valid) return `No valid bid (${names[0]}: ${a.reason}; ${names[1]}: ${b.reason}) — order goes to nobody.`;
  if (a.valid && !b.valid) return `${names[0]} wins unopposed: ${names[1]} ${b.reason}.`;
  if (!a.valid && b.valid) return `${names[1]} wins unopposed: ${names[0]} ${a.reason}.`;
  if (a.bid === b.bid) return `Equal bids ${a.bid}: fixed seat priority (seat ${SEAT_PRIORITY}) gives it to ${names[SEAT_PRIORITY]}.`;
  const w = a.bid < b.bid ? 0 : 1;
  return `${names[w]} wins: lowest valid bid ${entry.seats[w].bid} beats ${entry.seats[1 - w].bid}.`;
}
function playLeg(orders, seatBots, seed, leg) {
  const capacity = [START_CAPACITY, START_CAPACITY], score = [0, 0], entries = [];
  for (const order of orders) {
    const seats = seatBots.map((bot, seat) => {
      const state = { order, ownCapacity: capacity[seat], ownScore: score[seat],
        ordersLeft: ORDERS_PER_DUEL - order.index, seat, leg, seed: hashSeed(seed) };
      let raw = null; try { raw = bot.bid(state); } catch { raw = null; }
      return { botId: bot.id, ...validateBid(raw, order, capacity[seat]) };
    });
    let winner = null;
    if (seats[0].valid && seats[1].valid) winner = seats[0].bid === seats[1].bid ? SEAT_PRIORITY : (seats[0].bid < seats[1].bid ? 0 : 1);
    else if (seats[0].valid) winner = 0; else if (seats[1].valid) winner = 1;
    let profit = 0;
    if (winner !== null) { capacity[winner] -= order.size; profit = seats[winner].bid - orderCost(order); score[winner] += profit; }
    const entry = { leg, index: order.index, size: order.size, ceiling: order.ceiling, cost: orderCost(order),
      seats, winner, winnerBotId: winner === null ? null : seatBots[winner].id, profit,
      capacityAfter: [...capacity], scoreAfter: [...score] };
    entry.why = explainOrder(entry, seatBots.map((b) => b.name));
    entries.push(entry);
  }
  return { leg, seatBotIds: seatBots.map((b) => b.id), entries, score: [...score], capacityLeft: [...capacity] };
}
// botA/botB are bot objects. Leg 1: A in seat 0. Leg 2: same orders, seats swapped.
export function playDuel(botA, botB, seed) {
  const orders = generateOrders(seed);
  const legs = [playLeg(orders, [botA, botB], seed, 0), playLeg(orders, [botB, botA], seed, 1)];
  const totalA = legs[0].score[0] + legs[1].score[1];
  const totalB = legs[0].score[1] + legs[1].score[0];
  const log = { format: 'botarena-duel/v1', seed: String(seed), botA: botA.id, botB: botB.id,
    rules: { orders: ORDERS_PER_DUEL, startCapacity: START_CAPACITY, costPerUnit: COST_PER_UNIT, seatPriority: SEAT_PRIORITY },
    orders, legs, totals: { [botA.id]: totalA, [botB.id]: totalB },
    winnerBotId: totalA === totalB ? null : (totalA > totalB ? botA.id : botB.id) };
  log.hash = hashDuelLog(log);
  return log;
}
export function hashDuelLog(log) { // short stable hash of the canonical log (hash field excluded)
  const { hash, ...rest } = log; const text = JSON.stringify(rest);
  let h1 = 2166136261, h2 = 42424242;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 1597334677); }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
}
export function runRoundRobin(bots, seeds) { // each pair, both seat orders, per seed
  const table = new Map(bots.map((b) => [b.id, { bot: b, w: 0, d: 0, l: 0, points: 0, scoreSum: 0, duels: 0 }]));
  for (let i = 0; i < bots.length; i++) for (let j = 0; j < bots.length; j++) {
    if (i === j) continue;
    for (const seed of seeds) {
      const log = playDuel(bots[i], bots[j], seed);
      const row = table.get(bots[i].id), opp = table.get(bots[j].id);
      row.duels++; row.scoreSum += log.totals[bots[i].id];
      if (log.winnerBotId === bots[i].id) { row.w++; row.points += 3; }
      else if (log.winnerBotId === null) { row.d++; row.points += 1; }
      else row.l++;
      void opp;
    }
  }
  return [...table.values()].map((r) => ({ ...r, avgScore: r.duels ? r.scoreSum / r.duels : 0 }))
    .sort((x, y) => y.points - x.points || y.avgScore - x.avgScore || x.bot.id.localeCompare(y.bot.id));
}
export function compareBotVersions(botX, botY, opponents, seeds) {
  const rows = [], changedOrders = [];
  let totalX = 0, totalY = 0;
  for (const opp of opponents) for (const seed of seeds) {
    const lx = playDuel(botX, opp, seed), ly = playDuel(botY, opp, seed);
    const sx = lx.totals[botX.id], sy = ly.totals[botY.id];
    totalX += sx; totalY += sy;
    rows.push({ opponent: opp, seed: String(seed), scoreX: sx, scoreY: sy, diff: sy - sx,
      oppScoreX: lx.totals[opp.id], oppScoreY: ly.totals[opp.id], hashX: lx.hash, hashY: ly.hash });
    for (let leg = 0; leg < 2; leg++) for (let k = 0; k < ORDERS_PER_DUEL; k++) {
      const ex = lx.legs[leg].entries[k], ey = ly.legs[leg].entries[k];
      const wonX = ex.winnerBotId === botX.id, wonY = ey.winnerBotId === botY.id;
      if (wonX !== wonY || (wonX && ex.profit !== ey.profit))
        changedOrders.push({ opponent: opp, seed: String(seed), leg, index: k, size: ex.size, ceiling: ex.ceiling,
          x: wonX ? `won +${ex.profit}` : 'lost/passed', y: wonY ? `won +${ey.profit}` : 'lost/passed' });
    }
  }
  return { rows, changedOrders, totalX, totalY, diff: totalY - totalX };
}
