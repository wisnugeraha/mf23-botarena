// One kart, drawn from behind with plain canvas shapes: fat rear tyres, body,
// spoiler, exhausts, driver + helmet. Colour is what tells racers apart.
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// drawKart(ctx, cx, groundY, w, racer, opts): w is the kart's screen width.
export function drawKart(ctx, cx, groundY, w, racer, opts = {}) {
  const h = w * 0.72, steer = opts.steer || 0, spin = opts.spin || 0;
  ctx.save();
  ctx.translate(cx, groundY);
  if (spin > 0) ctx.rotate(Math.sin(spin * 22) * 0.5);
  ctx.rotate(steer * 0.045 + (opts.drift ? steer * 0.10 : 0));
  // shadow
  ctx.fillStyle = 'rgba(20,16,40,0.35)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  // boost flames
  if (opts.boost) {
    for (const s of [-1, 1]) {
      const fl = w * (0.20 + 0.10 * Math.sin((opts.time || 0) * 40 + s));
      const grad = ctx.createLinearGradient(s * w * 0.16, -h * 0.16, s * w * 0.16, -h * 0.16 + fl);
      grad.addColorStop(0, '#fff6c9'); grad.addColorStop(0.4, '#ffb400'); grad.addColorStop(1, 'rgba(239,71,111,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(s * w * 0.16 - w * 0.055, -h * 0.18); ctx.lineTo(s * w * 0.16 + w * 0.055, -h * 0.18);
      ctx.lineTo(s * w * 0.16, -h * 0.18 + fl); ctx.closePath(); ctx.fill();
    }
  }
  // rear tyres
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#1d2130';
    roundRect(ctx, s * w * 0.50 - w * 0.13, -h * 0.34, w * 0.26, h * 0.34, w * 0.07); ctx.fill();
    ctx.fillStyle = '#454d66';
    roundRect(ctx, s * w * 0.50 - w * 0.13, -h * 0.34, w * 0.26, h * 0.09, w * 0.04); ctx.fill();
    ctx.fillStyle = '#d9deea';
    ctx.beginPath(); ctx.arc(s * w * 0.50, -h * 0.15, w * 0.055, 0, Math.PI * 2); ctx.fill();
  }
  // body
  ctx.fillStyle = racer.paint;
  roundRect(ctx, -w * 0.40, -h * 0.46, w * 0.80, h * 0.34, w * 0.10); ctx.fill();
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -w * 0.40, -h * 0.24, w * 0.80, h * 0.12, w * 0.05); ctx.fill();
  // number roundel
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -h * 0.34, w * 0.105, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.font = `900 ${Math.max(9, w * 0.13)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(opts.number ?? ''), 0, -h * 0.335);
  // exhausts
  ctx.fillStyle = '#8b93a7';
  for (const s of [-1, 1]) { roundRect(ctx, s * w * 0.16 - w * 0.05, -h * 0.20, w * 0.10, h * 0.09, w * 0.03); ctx.fill(); }
  // seat + driver torso
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -w * 0.20, -h * 0.66, w * 0.40, h * 0.28, w * 0.08); ctx.fill();
  ctx.fillStyle = racer.paint;
  roundRect(ctx, -w * 0.16, -h * 0.70, w * 0.32, h * 0.24, w * 0.09); ctx.fill();
  // arms to the wheel
  ctx.strokeStyle = racer.trim; ctx.lineWidth = Math.max(2, w * 0.055); ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * w * 0.15, -h * 0.62);
    ctx.lineTo(s * w * 0.24 + steer * w * 0.03, -h * 0.50); ctx.stroke();
  }
  // helmet with visor stripe
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(steer * w * 0.02, -h * 0.82, w * 0.165, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.paint;
  ctx.beginPath(); ctx.arc(steer * w * 0.02, -h * 0.82, w * 0.165, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillStyle = '#26324d';
  roundRect(ctx, -w * 0.13 + steer * w * 0.02, -h * 0.86, w * 0.26, h * 0.075, w * 0.03); ctx.fill();
  // spoiler on struts
  ctx.fillStyle = racer.trim;
  for (const s of [-1, 1]) ctx.fillRect(s * w * 0.30 - w * 0.025, -h * 0.94, w * 0.05, h * 0.30);
  roundRect(ctx, -w * 0.46, -h * 1.02, w * 0.92, h * 0.10, w * 0.04); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `800 ${Math.max(7, w * 0.062)}px system-ui, sans-serif`;
  if (w > 90) ctx.fillText(racer.name, 0, -h * 0.97);
  // shield bubble / starfruit aura
  if (opts.shield || opts.star) {
    ctx.strokeStyle = opts.star ? 'rgba(255,214,64,0.95)' : 'rgba(140,220,255,0.9)';
    ctx.fillStyle = opts.star ? 'rgba(255,214,64,0.16)' : 'rgba(140,220,255,0.14)';
    ctx.lineWidth = Math.max(2, w * 0.018);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.46, w * 0.62, h * 0.58, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
export { roundRect };
