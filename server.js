// Server utama: membaca komentar/gift/like TikTok Live, membuat balasan otomatis,
// lalu meneruskan semuanya ke overlay game (Browser Source di TikTok Live Studio / OBS).
import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';
import { MENU } from './menu.js';
import { replyBatch, aiEnabled, aiModel, sellerName } from './responder.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

const app = express();
app.get('/favicon.ico', (_q, r) => r.status(204).end());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/three', express.static(path.join(__dirname, 'node_modules/three')));
const server = http.createServer(app);
const io = new Server(server);

// ---------------- Antrian komentar -> AI (batch) ----------------
const pending = [];
const lastSeen = new Map(); // cooldown per penonton
const COOLDOWN_MS = 2500;
const MAX_BACKLOG = 20;
const BATCH = 6;
let seq = 0;
let busy = false;

function onChat({ uniqueId, nickname, comment, avatar }) {
  comment = String(comment || '').trim().slice(0, 200);
  if (!comment) return;
  const user = uniqueId || nickname || 'penonton';
  const name = (nickname || uniqueId || 'kak').slice(0, 24);
  io.emit('chat', { user, nickname: name, comment, avatar });

  const now = Date.now();
  if (now - (lastSeen.get(user) || 0) < COOLDOWN_MS) return;
  lastSeen.set(user, now);
  pending.push({ id: String(++seq), user, nickname: name, comment, avatar });
  // Jika chat sangat ramai, buang komentar lama agar balasan tetap terasa "live".
  while (pending.length > MAX_BACKLOG) pending.shift();
}

async function pump() {
  if (busy || pending.length === 0) return;
  busy = true;
  const batch = pending.splice(0, BATCH);
  try {
    const replies = await replyBatch(batch);
    for (const c of batch) {
      const r = replies.get(c.id);
      if (!r) continue;
      io.emit('reply', { user: c.user, nickname: c.nickname, avatar: c.avatar, comment: c.comment, ...r });
    }
  } finally {
    busy = false;
  }
}
setInterval(pump, 700);

// ---------------- Koneksi TikTok Live ----------------
let conn = null;
let status = { state: 'idle', username: process.env.TIKTOK_USERNAME || '', message: 'Belum terhubung' };
const setStatus = (s) => { status = { ...status, ...s }; io.emit('status', publicStatus()); console.log('[TikTok]', status.state, status.message); };
const publicStatus = () => ({ ...status, ai: aiEnabled(), model: aiModel, seller: sellerName });

const userOf = (d) => ({
  uniqueId: d?.user?.uniqueId || d?.uniqueId,
  nickname: d?.user?.nickname || d?.nickname,
  avatar: d?.user?.profilePicture?.url?.[0] || d?.user?.profilePicture?.urls?.[0] || d?.profilePictureUrl || '',
});

async function connectTikTok(username, retry = 0) {
  username = String(username || '').replace(/^@/, '').trim();
  if (!username) return setStatus({ state: 'error', message: 'Username kosong' });
  await disconnectTikTok();
  setStatus({ state: 'connecting', username, message: `Menghubungkan ke @${username}...` });
  const hasSession = process.env.TIKTOK_SESSION_ID && process.env.TIKTOK_TARGET_IDC;
  conn = new TikTokLiveConnection(username, {
    enableExtendedGiftInfo: true,
    ...(process.env.EULER_API_KEY ? { apiKey: process.env.EULER_API_KEY } : {}),
    ...(hasSession ? {
      authenticateWs: true,
      session: { cookie: { type: 'cookie', value: { sessionId: process.env.TIKTOK_SESSION_ID, ttTargetIdc: process.env.TIKTOK_TARGET_IDC } } },
    } : {}),
  });

  let wsLogged = false;
  conn.on('websocketConnected', () => console.log('[TikTok] WebSocket terbuka!'));
  conn.on(WebcastEvent.CHAT, (d) => { console.log('[CHAT]', d?.user?.uniqueId, ':', d?.comment); onChat({ ...userOf(d), comment: d.comment }); });
  conn.on(WebcastEvent.LIKE, (d) => { if (!wsLogged) { wsLogged = true; console.log('[TikTok] Data live masuk (LIKE)'); } io.emit('like', { ...userOf(d), count: d.likeCount || 1, total: d.totalLikeCount }); });
  conn.on(WebcastEvent.GIFT, (d) => {
    // Gift beruntun (streak) hanya dihitung saat streak selesai.
    if (d.giftType === 1 && !d.repeatEnd) return;
    const diamonds = (d.giftDetails?.diamondCount || d.diamondCount || 1) * (d.repeatCount || 1);
    console.log('[GIFT]', d?.user?.uniqueId, d.giftDetails?.giftName || d.giftName, diamonds);
    io.emit('gift', { ...userOf(d), giftName: d.giftDetails?.giftName || d.giftName || 'Gift', count: d.repeatCount || 1, diamonds });
  });
  conn.on(WebcastEvent.MEMBER, (d) => io.emit('member', userOf(d)));
  conn.on(WebcastEvent.FOLLOW, (d) => io.emit('follow', userOf(d)));
  conn.on(WebcastEvent.SHARE, (d) => io.emit('share', userOf(d)));
  conn.on(WebcastEvent.ROOM_USER, (d) => { if (!wsLogged) { wsLogged = true; console.log('[TikTok] Data live masuk (penonton:', d.viewerCount, ')'); } io.emit('viewers', { count: d.viewerCount }); });
  conn.on(WebcastEvent.STREAM_END, () => setStatus({ state: 'ended', message: 'Live telah berakhir' }));
  conn.on('disconnected', () => { if (status.state === 'connected') setStatus({ state: 'disconnected', message: 'Terputus dari live' }); });
  conn.on('error', (e) => console.warn('[TikTok] error:', e?.message || e));

  try {
    const st = await conn.connect();
    setStatus({ state: 'connected', message: `Terhubung ke live @${username} (room ${st.roomId})` });
  } catch (e) {
    const msg = e?.message || String(e);
    if (msg.includes('DEVICE_BLOCKED') && retry < 2) {
      console.log('[TikTok] DEVICE_BLOCKED, mencoba ulang dengan perangkat baru...');
      return connectTikTok(username, retry + 1);
    }
    setStatus({ state: 'error', message: `Gagal terhubung: ${msg}. Pastikan akun sedang LIVE.` });
  }
}

async function disconnectTikTok() {
  if (!conn) return;
  try { await conn.disconnect(); } catch {}
  conn.removeAllListeners?.();
  conn = null;
}

// ---------------- Socket.io: overlay & panel kontrol ----------------
io.on('connection', (socket) => {
  socket.emit('init', { menu: MENU, status: publicStatus() });
  socket.on('tiktok:connect', (u) => connectTikTok(u));
  socket.on('tiktok:disconnect', async () => { await disconnectTikTok(); setStatus({ state: 'idle', message: 'Diputus manual' }); });
  // Simulasi (untuk uji coba tanpa live)
  socket.on('sim:chat', (d) => onChat({ uniqueId: d.user, nickname: d.user, comment: d.comment }));
  socket.on('sim:like', (d) => io.emit('like', { uniqueId: d.user, nickname: d.user, count: d.count || 15 }));
  socket.on('sim:gift', (d) => io.emit('gift', { uniqueId: d.user, nickname: d.user, giftName: d.giftName || 'Rose', count: 1, diamonds: d.diamonds || 1 }));
  socket.on('sim:follow', (d) => io.emit('follow', { uniqueId: d.user, nickname: d.user }));
  socket.on('game:reset', () => io.emit('game:reset'));
});

server.listen(PORT, () => {
  console.log(`\n🍜 Warung Live berjalan di http://localhost:${PORT}`);
  console.log(`   Overlay game : http://localhost:${PORT}/`);
  console.log(`   Panel kontrol: http://localhost:${PORT}/control.html`);
  console.log(`   AI Gemini    : ${aiEnabled() ? 'AKTIF (' + aiModel + ')' : 'NONAKTIF (pakai balasan kata kunci)'}\n`);
  if (status.username) connectTikTok(status.username);
});
