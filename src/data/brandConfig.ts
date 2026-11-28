import type { PromoRule } from '../types';

export const STORE_INFO = {
  name: 'ORTUKILL KEDIRI - ATLAS AMER KEDIRI',
  shortName: 'ORTUKILL KEDIRI',
  brandMark: 'ORTUKILLKEDIRI',
  subtitle: 'ORANG TUA KELILING KEDIRI',
  tagline: 'MELAYANI SETIAP KEBUTUHAN MINUM LUCU KAMU',
  since: 'SINCE 1928',
  phone: '087779779796',
  waNumber: '6287779779796',
  gmbName: 'ATLAS AMER KEDIRI',
  gmbUrl: 'https://share.google/WtomCxyFQIuppXiF0',
  promoBanner: 'GRATIS ONGKIR RADIUS 10KM',
  operatingHours: '24 JAM NON-STOP',
  city: 'Kediri, Jawa Timur',
  origin: {
    lat: -7.80925,
    lng: 112.022222,
    coordLabel: '7°48\'33.3"S 112°01\'20.0"E',
    label: 'Ortukill ATLAS AMER KEDIRI',
    freeShippingRadiusKm: 10,
  },
} as const;

export const OFFICIAL_CATEGORIES = [
  'SEMUA',
  'ANGGUR',
  'VODKA',
  'BIR',
  'ARAK',
  'WHISKY',
  'SOJU',
  'RUM',
] as const;

export const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  ANGGUR: 'Atlas, Kawa Kawa, Anggur Merah Gold, Kolesom, Intisari, Anggur Api & Alexis',
  VODKA: 'Iceland Vodka Mix, Iceland Tower, New Port, Friendship & Mc Donald',
  BIR: 'Prost Lager, Prost Alster, Bintang Pilsener, Singaraja, Konig & Guinness',
  ARAK: 'Arak Bali Tutup Hitam 25% & Tutup Merah 40%',
  WHISKY: 'Drum Whisky Red, Drum Sedang/Besar & Mc Donald Whisky',
  SOJU: 'Bae Soju Plum, Lychee & Citrus',
  RUM: 'Captain Morgan Spice Gold & Spliced Apple',
};

export const INITIAL_PROMOS: PromoRule[] = [
  {
    id: 'promo-5rb',
    code: 'PROMO 5RB',
    name: 'PROMO 5RB',
    type: 'FIXED',
    value: 5000,
    minOrder: 0,
    description: 'Potongan langsung Rp 5.000 (SKU: PROMO 5RB)',
    isActive: true,
  },
  {
    id: 'promo-10k',
    code: 'PROMO-10K',
    name: 'Promo Belanja Rp 10.000',
    type: 'FIXED',
    value: 10000,
    minOrder: 100000,
    description: 'Potongan Rp 10.000 untuk belanja minimal Rp 100.000',
    isActive: true,
  },
  {
    id: 'promo-20k',
    code: 'PROMO-20K',
    name: 'Promo Sultan Rp 20.000',
    type: 'FIXED',
    value: 20000,
    minOrder: 200000,
    description: 'Potongan Rp 20.000 untuk belanja minimal Rp 200.000',
    isActive: true,
  },
  {
    id: 'promo-member-5pct',
    code: 'MEMBER-5%',
    name: 'Diskon Member 5%',
    type: 'PERCENT',
    value: 5,
    minOrder: 150000,
    description: 'Diskon 5% untuk pelanggan tetap minimal Rp 150.000',
    isActive: true,
  },
];
