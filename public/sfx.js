// Efek suara prosedural (Web Audio API) tanpa file audio eksternal.
const muted = new URLSearchParams(location.search).get('mute') === '1';
let ctx = null;
let noiseBuf = null;

function ensureCtx() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Buka kunci audio pada interaksi pertama (dibutuhkan sebagian browser)
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => ensureCtx(), { once: true, passive: true }));

function tone(freq, dur, { type = 'sine', vol = 0.12, delay = 0, slideTo = null } = {}) {
  const c = ensureCtx();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  /** Pesanan baru masuk */
  order() {
    tone(523, 0.09, { type: 'triangle', vol: 0.1 });
    tone(659, 0.12, { type: 'triangle', vol: 0.1, delay: 0.07 });
  },
  /** Bel dapur + koin saat makanan disajikan */
  serve() {
    tone(1318, 0.28, { type: 'sine', vol: 0.12 });
    tone(1975, 0.35, { type: 'sine', vol: 0.08, delay: 0.06 });
    tone(1568, 0.18, { type: 'triangle', vol: 0.09, delay: 0.18 });
  },
  /** Desisan wajan halus saat memasak */
  sizzle() {
    const c = ensureCtx();
    if (!c || c.state !== 'running') return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 0.25, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    filter.Q.value = 1.4;
    const gain = c.createGain();
    const t = c.currentTime;
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.035, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t);
  },
  /** Like masuk */
  like() {
    tone(580, 0.08, { type: 'sine', vol: 0.06, slideTo: 880 });
  },
  /** Gift masuk (fanfare) */
  gift() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.13, delay: i * 0.07 }));
  },
  /** Follow baru */
  follow() {
    tone(659, 0.12, { type: 'sine', vol: 0.09 });
    tone(880, 0.18, { type: 'sine', vol: 0.09, delay: 0.09 });
  },
};
