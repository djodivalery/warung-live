// Daftar menu warung. `keywords` dipakai untuk mendeteksi pesanan dari komentar penonton.
// `cook` = lama memasak (detik) sebelum dipercepat oleh like/gift.
export const MENU = [
  { id: 'nasgor', name: 'Nasi Goreng', emoji: '🍛', price: 15000, cook: 9, color: '#c8792b', keywords: ['nasi goreng', 'nasgor', 'nasigoreng'] },
  { id: 'bakso', name: 'Bakso', emoji: '🍲', price: 15000, cook: 7, color: '#8a5a3b', keywords: ['bakso', 'baso', 'pentol'] },
  { id: 'mieayam', name: 'Mie Ayam', emoji: '🍜', price: 13000, cook: 8, color: '#e2b04a', keywords: ['mie ayam', 'mi ayam', 'mieayam', 'mie'] },
  { id: 'sate', name: 'Sate Ayam', emoji: '🍢', price: 20000, cook: 10, color: '#7a3b1d', keywords: ['sate', 'satay', 'sate ayam'] },
  { id: 'soto', name: 'Soto Ayam', emoji: '🥣', price: 14000, cook: 7, color: '#f0c419', keywords: ['soto'] },
  { id: 'gado', name: 'Gado-Gado', emoji: '🥗', price: 12000, cook: 6, color: '#7bb342', keywords: ['gado gado', 'gado-gado', 'gado', 'pecel'] },
  { id: 'rendang', name: 'Nasi Rendang', emoji: '🥘', price: 22000, cook: 11, color: '#5d2a12', keywords: ['rendang', 'nasi padang', 'padang'] },
  { id: 'martabak', name: 'Martabak Manis', emoji: '🥞', price: 25000, cook: 10, color: '#d99b3c', keywords: ['martabak', 'terang bulan'] },
  { id: 'lele', name: 'Pecel Lele', emoji: '🐟', price: 16000, cook: 8, color: '#b5651d', keywords: ['lele', 'pecel lele', 'ikan'] },
  { id: 'gorengan', name: 'Gorengan', emoji: '🍤', price: 5000, cook: 4, color: '#e0a339', keywords: ['gorengan', 'bakwan', 'tahu isi', 'tempe goreng', 'pisang goreng'] },
  { id: 'esteh', name: 'Es Teh Manis', emoji: '🧋', price: 5000, cook: 3, color: '#a0522d', keywords: ['es teh', 'esteh', 'teh', 'minum'] },
  { id: 'cendol', name: 'Es Cendol', emoji: '🍧', price: 8000, cook: 4, color: '#4caf50', keywords: ['cendol', 'dawet', 'es campur'] },
];

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();

/** Cari item menu dari teks bebas. Mengembalikan item atau null. Keyword terpanjang dicek dulu. */
export function detectMenu(text) {
  const t = ` ${norm(text)} `;
  let best = null;
  let bestLen = 0;
  for (const item of MENU) {
    for (const k of item.keywords) {
      if (k.length > bestLen && t.includes(` ${k} `)) {
        best = item;
        bestLen = k.length;
      }
    }
  }
  return best;
}

export const rupiah = (n) => 'Rp' + n.toLocaleString('id-ID');
