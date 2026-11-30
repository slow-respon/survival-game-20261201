// Emberfall Vale — sound from nothing. One job: small synthesized sounds
// (no audio files, no network) for chops, pickups, hurt and howls.
export function createSound() {
  const s = { ctx: null, muted: false };
  s.ensure = () => {
    if (!s.ctx) {
      try { s.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { s.ctx = null; }
    }
    if (s.ctx && s.ctx.state === 'suspended') s.ctx.resume().catch(() => {});
    return s.ctx;
  };
  s.tone = (freqA, freqB, dur, type, vol) => {
    if (s.muted) return;
    const ctx = s.ensure();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freqA, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t + dur);
      g.gain.setValueAtTime(vol || 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* silence is fine */ }
  };
  s.chop = () => s.tone(140, 70, 0.09, 'triangle', 0.12);
  s.pickup = () => s.tone(520, 880, 0.12, 'sine', 0.08);
  s.build = () => { s.tone(180, 90, 0.12, 'square', 0.07); s.tone(90, 60, 0.16, 'triangle', 0.1); };
  s.hurt = () => s.tone(220, 55, 0.3, 'sawtooth', 0.12);
  s.eat = () => s.tone(300, 500, 0.1, 'sine', 0.07);
  s.howl = () => s.tone(320, 180, 0.9, 'sawtooth', 0.045);
  s.cook = () => s.tone(400, 700, 0.15, 'sine', 0.06);
  s.click = () => s.tone(600, 500, 0.05, 'sine', 0.05);
  return s;
}
