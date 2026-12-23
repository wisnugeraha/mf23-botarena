// Arena app: live duel, replay, leaderboard, version comparison, developer page.
// Every screen is driven by duel-engine.js — no hard-coded results.
import { playDuel, runRoundRobin, compareBotVersions } from './duel-engine.js';
import { BOT_REGISTRY, botById, botLabel } from './reference-bots.js';
import { exportDuelLogJson, importDuelLogJson, downloadDuelLog } from './duel-log-export-import.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const params = new URLSearchParams(location.search);
const state = { tab: params.get('shot') || 'arena', timer: null,
  arena: { a: 'taktik-v2', b: 'marge', seed: params.get('seed') || '2026', step: 0, log: null },
  replay: { a: 'taktik-v2', b: 'marge', seed: params.get('seed') || '2026', step: 0, log: null, imported: null },
  compare: { x: 'taktik-v1', y: 'taktik-v2', opps: ['sprint', 'marge', 'zufall-fix'], seeds: '11,2026,777' } };
if (state.tab === 'league') state.tab = 'league';
const botOptions = (sel) => BOT_REGISTRY.map((b) => `<option value="${b.id}" ${b.id === sel ? 'selected' : ''}>${botLabel(b)}</option>`).join('');
const flat = (log) => log.legs.flatMap((l) => l.entries);
function seedHash(log) { return `<div class="seedhash"><div><div class="k">Seed</div><div class="v">${esc(log.seed)}</div></div>
  <div><div class="k">Duel-log hash</div><div class="v">${log.hash}</div></div>
  <div class="muted">${botLabel(botById(log.botA))} vs ${botLabel(botById(log.botB))}<br>Totals ${log.totals[log.botA]} – ${log.totals[log.botB]}${log.winnerBotId ? ` · winner <b>${botLabel(botById(log.winnerBotId))}</b>` : ' · draw'}</div></div>`; }
function duelView(log, step) {
  const entries = flat(log), e = entries[Math.min(step, entries.length - 1)];
  const legBots = e.leg === 0 ? [log.botA, log.botB] : [log.botB, log.botA];
  const totalsSoFar = [0, 1].map((seat) => entries.slice(0, step + 1)
    .filter((x) => x.winnerBotId === legBots[seat]).reduce((s, x) => s + x.profit, 0));
  const card = (seat) => { const bot = botById(legBots[seat]), s = e.seats[seat];
    return `<div class="card botcard ${seat ? 'b' : 'a'} ${e.winner === seat ? 'win' : ''}">
      <div class="muted">SEAT ${seat}${seat === 0 ? ' · tie priority' : ''}</div><h2>${botLabel(bot)}</h2>
      <div class="bigscore">${totalsSoFar[seat]}</div><div class="muted">points so far (both legs)</div>
      <div class="bid">${s.bid === null ? 'PASS' : 'bid ' + s.bid} <span class="muted">(${s.reason})</span></div>
      <div class="capbar"><div class="capfill" style="width:${e.capacityAfter[seat] / 24 * 100}%"></div></div>
      <div>Capacity left <b>${e.capacityAfter[seat]} / 24</b> · leg score <b>${e.scoreAfter[seat]}</b></div>
      <p class="muted">${bot.blurb}</p></div>`; };
  const strip = (leg) => `<div class="muted">Leg ${leg + 1} ${leg ? '(seats swapped)' : ''}</div><div class="strip">${log.legs[leg].entries.map((x) =>
    `<div class="chip ${x.winner === null ? 'none' : x.winnerBotId === log.botA ? 'a' : 'b'} ${x === e ? 'cur' : ''}" title="#${x.index + 1} size ${x.size} ceiling ${x.ceiling}">${x.index + 1}</div>`).join('')}</div>`;
  return `${seedHash(log)}<div class="vs">${card(0)}
    <div class="card ordercard"><div class="muted">LEG ${e.leg + 1} OF 2 · ORDER</div><div class="num">#${e.index + 1} / 30</div>
    <div class="pills"><span>size ${e.size}</span><span>ceiling ${e.ceiling}</span><span>cost ${e.cost}</span></div>
    <p>Lowest valid bid wins.<br>Winner earns <b>bid − cost</b>${e.winner !== null ? ` = <b>+${e.profit}</b>` : ''}.</p></div>${card(1)}</div>
    <div class="why">⚖ ${esc(e.why)}</div>${strip(0)}${strip(1)}`;
}
function controls(kind, s) { return `<div class="controls card">
  <div><label>Bot A</label><select id="${kind}-a">${botOptions(s.a)}</select></div>
  <div><label>Bot B</label><select id="${kind}-b">${botOptions(s.b)}</select></div>
  <div><label>Seed</label><input id="${kind}-seed" value="${esc(s.seed)}" size="10"></div>
  <button class="act" id="${kind}-open">${kind === 'arena' ? '▶ New duel' : 'Open replay'}</button></div>`; }
function bindControls(kind, s, rerender) { $(`#${kind}-open`).onclick = () => {
  s.a = $(`#${kind}-a`).value; s.b = $(`#${kind}-b`).value; s.seed = $(`#${kind}-seed`).value || '1';
  s.log = playDuel(botById(s.a), botById(s.b), s.seed); s.step = 0; if (kind === 'replay') s.imported = null; rerender(); }; }

function renderArena() {
  const s = state.arena; if (!s.log) s.log = playDuel(botById(s.a), botById(s.b), s.seed);
  $('#app').innerHTML = controls('arena', s) + duelView(s.log, s.step) + `<div class="controls">
    <button class="ghost" id="back">⏮ Back</button><button class="act" id="play">${state.timer ? '⏸ Pause' : '▶ Play'}</button>
    <button class="ghost" id="fwd">Step ⏭</button><button class="ghost" id="end">⏩ Finish</button>
    <span class="muted">Move ${s.step + 1} / 60 (30 orders × 2 legs)</span></div>
    <div class="card"><h3>Order log</h3><table><tr><th>Leg#</th><th>Size</th><th>Ceil</th><th>Seat 0 bid</th><th>Seat 1 bid</th><th>Winner</th><th>+pts</th></tr>
    ${flat(s.log).slice(0, s.step + 1).slice(-8).map((e) => `<tr><td>${e.leg + 1}.${e.index + 1}</td><td>${e.size}</td><td>${e.ceiling}</td>
      <td>${e.seats[0].bid ?? 'pass'}</td><td>${e.seats[1].bid ?? 'pass'}</td>
      <td>${e.winnerBotId ? botLabel(botById(e.winnerBotId)) : 'nobody'}</td><td>${e.profit || ''}</td></tr>`).join('')}</table></div>`;
  bindControls('arena', s, renderArena);
  const go = (d) => { s.step = Math.max(0, Math.min(59, d)); renderArena(); };
  $('#back').onclick = () => go(s.step - 1); $('#fwd').onclick = () => go(s.step + 1); $('#end').onclick = () => go(59);
  $('#play').onclick = () => { if (state.timer) { clearInterval(state.timer); state.timer = null; renderArena(); }
    else state.timer = setInterval(() => { if (s.step >= 59) { clearInterval(state.timer); state.timer = null; } else s.step++; renderArena(); }, 650), renderArena(); };
}
function renderReplay() {
  const s = state.replay; if (!s.log) { s.log = playDuel(botById(s.a), botById(s.b), s.seed); }
  $('#app').innerHTML = controls('replay', s) + (s.imported ? `<div class="why">Imported log — hash ${s.imported.hashOk ? '✓ verified' : '✗ MISMATCH (recomputed ' + s.imported.recomputedHash + ')'}</div>` : '')
    + duelView(s.log, s.step) + `<div class="card"><label>Step through every order (move ${s.step + 1} / 60)</label>
    <input type="range" id="scrub" min="0" max="59" value="${s.step}">
    <div class="controls"><button class="ghost" id="rback">⏮ Prev order</button><button class="ghost" id="rfwd">Next order ⏭</button>
    <button class="ghost" id="dl">⬇ Export this log (JSON)</button></div></div>`;
  bindControls('replay', s, renderReplay);
  $('#scrub').oninput = (ev) => { s.step = +ev.target.value; renderReplay(); };
  $('#rback').onclick = () => { s.step = Math.max(0, s.step - 1); renderReplay(); };
  $('#rfwd').onclick = () => { s.step = Math.min(59, s.step + 1); renderReplay(); };
  $('#dl').onclick = () => downloadDuelLog(s.log);
}
function renderLeague() {
  const seeds = ['11', '2026', '777', '42'];
  const rows = runRoundRobin(BOT_REGISTRY, seeds);
  $('#app').innerHTML = `<div class="card"><h2>Leaderboard — round-robin</h2>
    <p class="muted">Every pair, both seat orders, seeds ${seeds.join(', ')} (${rows[0].duels} duels per bot). League points: 3 win · 1 draw · 0 loss.</p>
    <table><tr><th>#</th><th>Bot</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score / duel</th><th>Strategy</th></tr>
    ${rows.map((r, i) => `<tr class="${i === 0 ? 'hl' : ''}"><td>${i + 1}</td><td><b>${botLabel(r.bot)}</b></td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td>
      <td><b>${r.points}</b></td><td>${r.avgScore.toFixed(1)}</td><td class="muted">${r.bot.blurb}</td></tr>`).join('')}</table></div>`;
}
function renderCompare() {
  const c = state.compare, seeds = c.seeds.split(',').map((x) => x.trim()).filter(Boolean);
  const r = compareBotVersions(botById(c.x), botById(c.y), c.opps.map(botById), seeds);
  $('#app').innerHTML = `<div class="controls card">
    <div><label>Version X</label><select id="cx">${botOptions(c.x)}</select></div>
    <div><label>Version Y</label><select id="cy">${botOptions(c.y)}</select></div>
    ${c.opps.map((o, i) => `<div><label>Opponent ${i + 1}</label><select id="co${i}">${botOptions(o)}</select></div>`).join('')}
    <div><label>Seeds (same for X and Y)</label><input id="cseeds" value="${esc(c.seeds)}"></div>
    <button class="act" id="crun">Compare on identical tasks</button></div>
    <div class="card"><h2>${botLabel(botById(c.y))} vs ${botLabel(botById(c.x))}: <span class="${r.diff >= 0 ? 'pos' : 'neg'}">${r.diff >= 0 ? '+' : ''}${r.diff} points</span></h2>
    <p>Same 3 opponents, same seeds (${seeds.join(', ')}), same 30-order sequences. X total <b>${r.totalX}</b> · Y total <b>${r.totalY}</b> · ${r.changedOrders.length} orders changed result.</p>
    <table><tr><th>Opponent</th><th>Seed</th><th>X score</th><th>Y score</th><th>Δ Y−X</th><th>Log hashes X / Y</th></tr>
    ${r.rows.map((x) => `<tr><td>${botLabel(x.opponent)}</td><td>${esc(x.seed)}</td><td>${x.scoreX}</td><td>${x.scoreY}</td>
      <td class="${x.diff >= 0 ? 'pos' : 'neg'}">${x.diff >= 0 ? '+' : ''}${x.diff}</td><td class="muted">${x.hashX} / ${x.hashY}</td></tr>`).join('')}</table></div>
    <div class="card" style="margin-top:14px"><h3>Orders where the result changed (${r.changedOrders.length})</h3>
    <table><tr><th>Opponent</th><th>Seed</th><th>Leg#</th><th>Size/Ceil</th><th>X</th><th>Y</th></tr>
    ${r.changedOrders.slice(0, 14).map((x) => `<tr><td>${botLabel(x.opponent)}</td><td>${esc(x.seed)}</td><td>${x.leg + 1}.${x.index + 1}</td>
      <td>${x.size} / ${x.ceiling}</td><td>${x.x}</td><td>${x.y}</td></tr>`).join('')}</table></div>`;
  $('#crun').onclick = () => { c.x = $('#cx').value; c.y = $('#cy').value;
    c.opps = [0, 1, 2].map((i) => $(`#co${i}`).value); c.seeds = $('#cseeds').value; renderCompare(); };
}
function renderDev() {
  const s = state.arena; if (!s.log) s.log = playDuel(botById(s.a), botById(s.b), s.seed);
  $('#app').innerHTML = `<div class="grid2"><div class="card"><h2>Developer: bot interface</h2>
    <p>A bot is a JavaScript function. It receives only the visible state (sealed bids: never the opponent's bid or capacity) and returns an integer bid or <code>null</code> to pass.</p>
    <pre>import { defineBot, clampBid, orderCost }
  from './bot-interface.js';

export const myBot = defineBot({
  id: 'my-bot', name: 'MyBot', version: 'v1',
  blurb: 'What it does, in one line.',
  bid(state) {
    // state = { order:{index,size,ceiling},
    //   ownCapacity, ownScore, ordersLeft,
    //   seat, leg, seed }
    const cost = orderCost(state.order); // 3 × size
    if (state.order.ceiling &lt;= cost) return null;
    return clampBid(cost + 2, state.order,
                    state.ownCapacity);
  }
});</pre>
    <p><b>Add a bot:</b> put it in <code>game/src/reference-bots.js</code>, add it to <code>BOT_REGISTRY</code> — it then appears in Arena, Replay, Leaderboard and Compare. Valid bid: integer, above cost, ≤ ceiling, enough capacity; lowest wins, seat 0 wins ties.</p></div>
    <div class="card"><h2>Duel log export / import (JSON)</h2>
    <label>Export — current arena duel, seed ${esc(s.log.seed)}, hash ${s.log.hash}</label>
    <textarea id="export" readonly>${esc(exportDuelLogJson(s.log))}</textarea>
    <div class="controls"><button class="ghost" id="dl2">⬇ Download JSON</button></div>
    <label>Import — paste a botarena-duel/v1 log; hash is verified, then it opens in Replay</label>
    <textarea id="import" placeholder='{"format":"botarena-duel/v1", …}'></textarea>
    <div class="controls"><button class="act" id="doimport">Verify &amp; open in Replay</button><span id="imsg" class="muted"></span></div></div></div>`;
  $('#dl2').onclick = () => downloadDuelLog(s.log);
  $('#doimport').onclick = () => { try { const r = importDuelLogJson($('#import').value);
      state.replay.log = r.log; state.replay.imported = r; state.replay.step = 0; show('replay');
    } catch (err) { $('#imsg').textContent = '✗ ' + err.message; } };
}
const renderers = { arena: renderArena, replay: renderReplay, league: renderLeague, compare: renderCompare, dev: renderDev };
function show(tab) { state.tab = tab; if (state.timer) { clearInterval(state.timer); state.timer = null; }
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  (renderers[tab] || renderArena)(); }
document.querySelectorAll('#tabs button').forEach((b) => b.onclick = () => show(b.dataset.tab));
// Screenshot / deep-link states: ?shot=arena|replay|league|compare&seed=2026
if (params.get('shot') === 'arena') state.arena.step = 16;
if (params.get('shot') === 'replay') state.replay.step = 46;
show(state.tab in renderers ? state.tab : 'arena');
