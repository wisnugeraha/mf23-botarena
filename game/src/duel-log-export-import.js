// Duel log export / import: the full log as JSON, hash-verified on import.
import { hashDuelLog } from './duel-engine.js';

export function exportDuelLogJson(log) { return JSON.stringify(log, null, 2); }
export function importDuelLogJson(text) {
  const log = JSON.parse(text);
  if (log?.format !== 'botarena-duel/v1') throw new Error('Not a botarena-duel/v1 log.');
  if (!Array.isArray(log.orders) || log.orders.length !== 30) throw new Error('Log must hold exactly 30 orders.');
  if (!Array.isArray(log.legs) || log.legs.length !== 2) throw new Error('Log must hold two playings (seats swapped).');
  for (const leg of log.legs) {
    if (!Array.isArray(leg?.entries) || leg.entries.length !== 30)
      throw new Error('Each playing in the log must hold exactly 30 order entries.');
  }
  const recomputed = hashDuelLog(log);
  return { log, hashOk: recomputed === log.hash, recomputedHash: recomputed };
}
export function downloadDuelLog(log) {
  const blob = new Blob([exportDuelLogJson(log)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `botarena-${log.botA}-vs-${log.botB}-seed-${log.seed}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
