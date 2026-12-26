// Daftar 24 menu khas Nusantara dari berbagai provinsi Indonesia.
// `keywords` dipakai untuk mendeteksi pesanan (nama makanan maupun asal daerahnya).
export const MENU = [
  // Sumatera
  { id: 'mieaceh', name: 'Mie Aceh', origin: 'Aceh', emoji: '🍝', price: 18000, cook: 9, color: '#c84b31', keywords: ['mie aceh', 'mi aceh', 'aceh'] },
  { id: 'bika', name: 'Bika Ambon', origin: 'Medan', emoji: '🍰', price: 15000, cook: 7, color: '#f4c430', keywords: ['bika ambon', 'bika', 'medan', 'sumut'] },
  { id: 'rendang', name: 'Nasi Rendang', origin: 'Padang', emoji: '🥘', price: 22000, cook: 11, color: '#5d2a12', keywords: ['rendang', 'nasi padang', 'padang', 'sumbar'] },
  { id: 'pempek', name: 'Pempek', origin: 'Palembang', emoji: '🥟', price: 15000, cook: 7, color: '#d4a373', keywords: ['pempek', 'empek', 'kapal selam', 'palembang', 'sumsel'] },
  { id: 'martabak', name: 'Martabak Manis', origin: 'Bangka', emoji: '🥞', price: 25000, cook: 10, color: '#d99b3c', keywords: ['martabak', 'terang bulan', 'bangka'] },

  // Jawa, Betawi, Sunda & Madura
  { id: 'nasgor', name: 'Nasi Goreng', origin: 'Nusantara', emoji: '🍛', price: 15000, cook: 8, color: '#c8792b', keywords: ['nasi goreng', 'nasgor', 'nasigoreng'] },
  { id: 'gado', name: 'Gado-Gado', origin: 'Jakarta', emoji: '🥗', price: 12000, cook: 6, color: '#7bb342', keywords: ['gado gado', 'gado-gado', 'gado', 'pecel', 'jakarta', 'betawi'] },
  { id: 'seblak', name: 'Seblak', origin: 'Bandung', emoji: '🌶️', price: 13000, cook: 6, color: '#d62828', keywords: ['seblak', 'bandung', 'sunda', 'jabar'] },
  { id: 'mieayam', name: 'Mie Ayam', origin: 'Solo', emoji: '🍜', price: 13000, cook: 7, color: '#e2b04a', keywords: ['mie ayam', 'mi ayam', 'mieayam', 'mie', 'solo'] },
  { id: 'gudeg', name: 'Gudeg', origin: 'Jogja', emoji: '🍛', price: 18000, cook: 9, color: '#8d5524', keywords: ['gudeg', 'jogja', 'yogya', 'yogyakarta'] },
  { id: 'bakso', name: 'Bakso Malang', origin: 'Malang', emoji: '🍲', price: 15000, cook: 7, color: '#8a5a3b', keywords: ['bakso', 'baso', 'pentol', 'malang'] },
  { id: 'rawon', name: 'Rawon', origin: 'Surabaya', emoji: '🍲', price: 20000, cook: 9, color: '#2b1d14', keywords: ['rawon', 'surabaya', 'jatim'] },
  { id: 'soto', name: 'Soto Lamongan', origin: 'Lamongan', emoji: '🥣', price: 14000, cook: 7, color: '#f0c419', keywords: ['soto', 'lamongan'] },
  { id: 'sate', name: 'Sate Madura', origin: 'Madura', emoji: '🍢', price: 20000, cook: 9, color: '#7a3b1d', keywords: ['sate', 'satay', 'sate ayam', 'madura'] },
  { id: 'lele', name: 'Pecel Lele', origin: 'Jawa', emoji: '🐟', price: 16000, cook: 8, color: '#b5651d', keywords: ['lele', 'pecel lele', 'ikan'] },
  { id: 'gorengan', name: 'Gorengan', origin: 'Nusantara', emoji: '🍤', price: 5000, cook: 4, color: '#e0a339', keywords: ['gorengan', 'bakwan', 'tahu isi', 'tempe goreng', 'pisang goreng'] },

  // Bali & Nusa Tenggara
  { id: 'betutu', name: 'Ayam Betutu', origin: 'Bali', emoji: '🍗', price: 24000, cook: 10, color: '#b85d19', keywords: ['betutu', 'ayam betutu', 'bali'] },
  { id: 'taliwang', name: 'Ayam Taliwang', origin: 'Lombok', emoji: '🔥', price: 23000, cook: 10, color: '#c1121f', keywords: ['taliwang', 'ayam taliwang', 'lombok', 'ntb'] },

  // Kalimantan & Sulawesi
  { id: 'sotobanjar', name: 'Soto Banjar', origin: 'Banjarmasin', emoji: '🥣', price: 17000, cook: 8, color: '#e9c46a', keywords: ['soto banjar', 'banjar', 'banjarmasin', 'kalimantan', 'kalsel'] },
  { id: 'cotomakassar', name: 'Coto Makassar', origin: 'Makassar', emoji: '🍲', price: 22000, cook: 10, color: '#6f4e37', keywords: ['coto', 'coto makassar', 'makassar', 'sulsel'] },
  { id: 'tinutuan', name: 'Bubur Manado', origin: 'Manado', emoji: '🥣', price: 15000, cook: 7, color: '#e9d8a6', keywords: ['tinutuan', 'bubur manado', 'manado', 'sulut'] },

  // Maluku & Papua
  { id: 'papeda', name: 'Papeda', origin: 'Papua', emoji: '🐟', price: 20000, cook: 9, color: '#f4a261', keywords: ['papeda', 'kuah kuning', 'papua', 'maluku', 'ambon'] },

  // Minuman
  { id: 'esteh', name: 'Es Teh Manis', origin: 'Nusantara', emoji: '🧋', price: 5000, cook: 3, color: '#a0522d', keywords: ['es teh', 'esteh', 'teh', 'minum'] },
  { id: 'cendol', name: 'Es Cendol', origin: 'Nusantara', emoji: '🍧', price: 8000, cook: 4, color: '#4caf50', keywords: ['cendol', 'dawet', 'es campur'] },
];

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();

const REGION_ONLY = new Set(['aceh','medan','sumut','padang','sumbar','palembang','sumsel','bangka','jakarta','betawi','bandung','sunda','jabar','solo','jogja','yogya','yogyakarta','malang','surabaya','jatim','lamongan','madura','bali','lombok','ntb','banjar','banjarmasin','kalimantan','kalsel','makassar','sulsel','manado','sulut','papua','maluku','ambon','ikan','minum']);
const ORDER_INTENT = /\b(pesan|pesen|beli|mau|makan|pengen|pingin|order|minta|bungkus|satu|1|2|3|dong|yah|ya)\b/;

/** Cari item menu dari teks bebas. Mengembalikan item atau null. Keyword terpanjang dicek dulu. */
export function detectMenu(text) {
  const t = ` ${norm(text)} `;
  const hasIntent = ORDER_INTENT.test(t);
  let best = null;
  let bestLen = 0;
  for (const item of MENU) {
    for (const k of item.keywords) {
      if (REGION_ONLY.has(k) && !hasIntent) continue;
      if (k.length > bestLen && t.includes(` ${k} `)) {
        best = item;
        bestLen = k.length;
      }
    }
  }
  return best;
}

export const rupiah = (n) => 'Rp' + n.toLocaleString('id-ID');
