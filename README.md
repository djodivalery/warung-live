# 🍢 Warung Nusantara Live — Game TikTok Live Penjual Makanan

Game 3D interaktif untuk TikTok Live. Penonton **mengetik nama makanan di komentar**, lalu penjual ("Bang Joday")
**membalas otomatis** pakai AI Gemini, memasak pesanan, dan menyajikannya ke pelanggan yang membawa nama penonton.

## Fitur
- 🧑‍🍳 Balasan otomatis pakai AI Gemini (bahasa gaul Indonesia, tetap dalam peran); kalau AI mati/gagal, otomatis pakai balasan kata kunci
- 🍜 12 menu: nasi goreng, bakso, mie ayam, sate, soto, gado-gado, rendang, martabak, pecel lele, gorengan, es teh, es cendol
- 🧍 Pelanggan 3D antre dengan nama penonton + ikon pesanan + progress masak
- ❤️ **Like** = kecepatan masak x2 • 🎁 **Gift** = TURBO x3 + pesanan jadi prioritas (👑 VIP 5 menit) + confetti
- 🏆 Papan peringkat pelanggan setia (tersimpan, bisa direset dari panel)
- 💬 Promo otomatis saat chat sepi, anti-spam (cooldown per penonton, maks 2 pesanan aktif)
- 🔊 Opsional: penjual bersuara (`?tts=1`, memakai suara browser)

## Cara menjalankan
1. Pasang [Node.js 20+](https://nodejs.org) di PC yang dipakai untuk live.
2. Di folder ini:
   ```bash
   npm install
   cp .env.example .env     # lalu isi GEMINI_API_KEY (ambil gratis di https://aistudio.google.com/apikey)
   npm start
   ```
3. Buka **Panel Kontrol**: http://localhost:3000/control.html
   - Isi username TikTok (akun harus **sedang LIVE**), klik **Hubungkan**.
   - Bisa uji coba dulu dengan tombol simulasi / "Mode demo otomatis".

## Pasang di TikTok Live Studio / OBS
1. Tambah sumber **Browser Source** (TikTok Live Studio: *Add source → Link/Browser*).
2. URL: `http://localhost:3000/` (atau `http://localhost:3000/?tts=1` agar bersuara).
3. Ukuran **1080 × 1920** (portrait). Layout juga menyesuaikan kalau landscape.

## Pengaturan (`.env`)
| Variabel | Arti |
|---|---|
| `GEMINI_API_KEY` | API key Gemini. Kosongkan = mode kata kunci saja |
| `GEMINI_MODEL` | Default `gemini-helium` |
| `TIKTOK_USERNAME` | Opsional: langsung connect saat server menyala |
| `SELLER_NAME` | Nama penjual di AI (default Bang Joday) |
| `PORT` | Default 3000 |

Menu & harga bisa diubah di `menu.js`. Gaya bicara penjual diatur di prompt pada `responder.js`.

## Catatan penting
- Pembacaan komentar memakai library tidak resmi [`tiktok-live-connector`](https://github.com/zerodytrash/TikTok-Live-Connector).
  TikTok bisa mengubah sistemnya sewaktu-waktu; kalau gagal connect, update library: `npm i tiktok-live-connector@latest`.
- Balasan ditampilkan **di layar game** (bubble + suara), bukan diposting sebagai komentar TikTok —
  TikTok tidak menyediakan API resmi untuk mengirim komentar otomatis, dan bot komentar berisiko melanggar aturan TikTok.
- Komentar diproses berkelompok (maks 6 sekaligus) supaya hemat kuota API saat chat ramai.

## Struktur
```
server.js      → koneksi TikTok Live, antrian komentar, socket.io
responder.js   → otak penjual (Gemini + cadangan kata kunci)
menu.js        → daftar menu & deteksi pesanan
public/index.html, style.css, game.js → overlay game 3D (Three.js)
public/control.html → panel kontrol & simulasi
```
