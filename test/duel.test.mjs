// Headless logic test: rules, determinism, replay hash, leaderboard, compare, export/import.
import assert from 'node:assert';
import { playDuel, generateOrders, runRoundRobin, compareBotVersions, hashDuelLog } from '../game/src/duel-engine.js';
import { BOT_REGISTRY, botById } from '../game/src/reference-bots.js';
import { validateBid, clampBid } from '../game/src/bot-interface.js';
import { exportDuelLogJson, importDuelLogJson } from '../game/src/duel-log-export-import.js';

const orders = generateOrders('2026');
assert.equal(orders.length, 30);
for (const o of orders) { assert.ok(o.size >= 1 && o.size <= 5); assert.ok(o.ceiling >= 8 && o.ceiling <= 28); }
assert.deepEqual(generateOrders('2026'), orders, 'same seed, same orders');

const a = botById('taktik-v2'), b = botById('sprint');
const log1 = playDuel(a, b, '2026'), log2 = playDuel(a, b, '2026');
assert.equal(JSON.stringify(log1), JSON.stringify(log2), 'deterministic log');
assert.equal(log1.hash, hashDuelLog(log1));
assert.equal(log1.legs.length, 2);
assert.deepEqual(log1.legs[0].seatBotIds, [a.id, b.id]);
assert.deepEqual(log1.legs[1].seatBotIds, [b.id, a.id], 'seats swapped in leg 2');
assert.deepEqual(log1.legs[0].entries.map((e) => [e.size, e.ceiling]),
  log1.legs[1].entries.map((e) => [e.size, e.ceiling]), 'identical order sequence both legs');
for (const leg of log1.legs) {
  assert.equal(leg.entries.length, 30);
  for (const e of leg.entries) {
    assert.ok(e.capacityAfter.every((c) => c >= 0 && c <= 24));
    if (e.winner !== null) {
      const w = e.seats[e.winner];
      assert.ok(w.valid && w.bid > e.cost && w.bid <= e.ceiling);
      assert.equal(e.profit, w.bid - e.cost);
      if (e.seats[1 - e.winner].valid) assert.ok(w.bid <= e.seats[1 - e.winner].bid, 'lowest valid bid wins');
      if (e.seats[0].valid && e.seats[1].valid && e.seats[0].bid === e.seats[1].bid) assert.equal(e.winner, 0, 'seat 0 tie priority');
    } else assert.ok(!e.seats[0].valid && !e.seats[1].valid, 'nobody only when no valid bid');
  }
}
assert.equal(log1.totals[a.id], log1.legs[0].score[0] + log1.legs[1].score[1]);
assert.equal(validateBid(15, { size: 5, ceiling: 28 }, 24).valid, false, 'bid at cost invalid');
assert.equal(validateBid(16, { size: 5, ceiling: 28 }, 4).valid, false, 'not enough capacity');
assert.equal(validateBid(29, { size: 5, ceiling: 28 }, 24).valid, false, 'above ceiling');
assert.equal(validateBid(16, { size: 5, ceiling: 28 }, 24).valid, true);

const table = runRoundRobin(BOT_REGISTRY, ['11', '2026']);
assert.equal(table.length, BOT_REGISTRY.length);
for (const r of table) { assert.equal(r.w + r.d + r.l, r.duels); assert.equal(r.points, r.w * 3 + r.d); }

const cmp = compareBotVersions(botById('taktik-v1'), botById('taktik-v2'),
  ['sprint', 'marge', 'zufall-fix'].map(botById), ['11', '2026', '777']);
assert.equal(cmp.rows.length, 9); assert.equal(cmp.diff, cmp.totalY - cmp.totalX);

assert.equal(clampBid(NaN, { size: 1, ceiling: 28 }, 24), null, 'NaN wanted bid passes');
assert.equal(clampBid(Infinity, { size: 1, ceiling: 28 }, 24), null, 'infinite wanted bid passes');

const round = importDuelLogJson(exportDuelLogJson(log1));
assert.ok(round.hashOk, 'export/import hash verifies');
const truncated = JSON.parse(exportDuelLogJson(log1));
truncated.legs[0].entries.pop();
assert.throws(() => importDuelLogJson(JSON.stringify(truncated)), /30 order entries/,
  'import rejects a playing with missing entries');
console.log(`OK duel ${a.id} vs ${b.id} seed 2026 totals ${log1.totals[a.id]}-${log1.totals[b.id]} hash ${log1.hash}`);
console.log(`OK leaderboard leader ${table[0].bot.id} ${table[0].points}pts; compare v2-v1 diff ${cmp.diff}, changed orders ${cmp.changedOrders.length}`);
