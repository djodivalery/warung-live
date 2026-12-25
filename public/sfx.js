// Efek suara prosedural (Web Audio API) tanpa file audio eksternal.
const muted = new URLSearchParams(location.search).get('mute') === '1';
let ctx = null;
let noiseBuf = null;
const listeners = new Set();

export function onAudioState(fn) {
  listeners.add(fn);
  fn(audioState());
}
export function audioState() {
  if (muted) return 'muted';
  if (!ctx) return 'locked';
  return ctx.state === 'running' ? 'ready' : 'locked';
}
function notify() {
  const st = audioState();
  listeners.forEach((fn) => fn(st));
}

export async function unlockAudio() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    ctx.onstatechange = notify;
  }
  if (ctx.state === 'suspended') {
    try { await ctx.resume(); } catch {}
  }
  notify();
  return ctx;
}

// Coba aktifkan otomatis (berhasil di OBS/Live Studio), dan buka kunci saat klik/sentuh/tombol pertama.
unlockAudio();
['pointerdown', 'touchstart', 'keydown'].forEach((ev) =>
  addEventListener(ev, () => unlockAudio(), { passive: true })
);

function tone(freq, dur, { type = 'sine', vol = 0.3, delay = 0, slideTo = null } = {}) {
  if (muted) return;
  if (!ctx) unlockAudio();
  const c = ctx;
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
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
    tone(523, 0.11, { type: 'triangle', vol: 0.28 });
    tone(659, 0.14, { type: 'triangle', vol: 0.28, delay: 0.08 });
  },
  /** Bel dapur + koin saat makanan disajikan */
  serve() {
    tone(1318, 0.3, { type: 'sine', vol: 0.32 });
    tone(1975, 0.36, { type: 'sine', vol: 0.22, delay: 0.06 });
    tone(1568, 0.2, { type: 'triangle', vol: 0.25, delay: 0.18 });
  },
  /** Desisan wajan halus saat memasak */
  sizzle() {
    if (muted || !ctx || ctx.state !== 'running') return;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  },
  /** Like masuk */
  like() {
    tone(580, 0.09, { type: 'sine', vol: 0.18, slideTo: 880 });
  },
  /** Gift masuk (fanfare, lebih megah untuk gift besar) */
  gift(big = false) {
    const notes = big ? [523, 659, 784, 1046, 1318, 1568] : [523, 659, 784, 1046];
    notes.forEach((f, i) => tone(f, big ? 0.3 : 0.24, { type: 'triangle', vol: 0.34, delay: i * 0.065 }));
  },
  /** Follow baru */
  follow() {
    tone(659, 0.12, { type: 'sine', vol: 0.25 });
    tone(880, 0.18, { type: 'sine', vol: 0.25, delay: 0.09 });
  },
};
