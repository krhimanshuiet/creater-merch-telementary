import type { Currency } from '@merch/telemetry-sdk';

export interface CatalogProduct {
  id: string;
  sku: string;
  title: string;
  artistId: string;
  artistName: string;
  category: 'Hoodies' | 'Tees' | 'Stickers' | 'Posters';
  price: number;
  currency: Currency;
  accentColor: string;
  badge: string;
  description: string;
}

export const CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    id: 'art-space-cat',
    sku: 'RB-HD-001',
    title: 'Orbital Space Cat Heavyweight Hoodie',
    artistId: 'artist_luna_ink',
    artistName: 'Luna Ink Studio',
    category: 'Hoodies',
    price: 48.0,
    currency: 'USD',
    accentColor: '#7c3aed',
    badge: 'Bestseller',
    description: 'Independent creator illustration printed on organic fleece. Ships worldwide.',
  },
  {
    id: 'art-pixel-ramen',
    sku: 'TP-TS-002',
    title: 'Midnight Pixel Ramen Oversized Tee',
    artistId: 'artist_koji_8bit',
    artistName: 'Koji 8-Bit',
    category: 'Tees',
    price: 26.0,
    currency: 'USD',
    accentColor: '#ea580c',
    badge: 'Trending',
    description: 'Retro isometric ramen shop graphic on 100% combed ring-spun cotton.',
  },
  {
    id: 'art-synth-wave',
    sku: 'RB-ST-003',
    title: 'Neon Telemetry Horizon Matte Sticker',
    artistId: 'artist_grid_pulse',
    artistName: 'GridPulse',
    category: 'Stickers',
    price: 4.5,
    currency: 'USD',
    accentColor: '#0891b2',
    badge: 'Die-Cut Vinyl',
    description: 'Weatherproof matte die-cut sticker crafted for laptops, water bottles, and decks.',
  },
  {
    id: 'art-botanical-koi',
    sku: 'RB-PS-004',
    title: 'Botanical Koi Woodblock Art Print',
    artistId: 'artist_sora_press',
    artistName: 'Sora Press',
    category: 'Posters',
    price: 22.0,
    currency: 'USD',
    accentColor: '#059669',
    badge: 'Archival Matte',
    description: 'Museum-grade giclee art poster on 240gsm acid-free textured stock.',
  },
  {
    id: 'art-cyber-shiba',
    sku: 'TP-HD-005',
    title: 'Cyberpunk Shiba Pullover Hoodie',
    artistId: 'artist_neon_bark',
    artistName: 'NeonBark',
    category: 'Hoodies',
    price: 52.0,
    currency: 'USD',
    accentColor: '#db2777',
    badge: 'Artist Pick',
    description: 'High-contrast neon halftone graphic engineered by independent Tokyo illustrator.',
  },
  {
    id: 'art-coffee-loop',
    sku: 'TP-TS-006',
    title: 'Async Espresso Event Loop Tee',
    artistId: 'artist_dev_craft',
    artistName: 'DevCraft Goods',
    category: 'Tees',
    price: 28.0,
    currency: 'USD',
    accentColor: '#2563eb',
    badge: 'New Drop',
    description: 'Microtask queue diagram tee for engineers who profile Core Web Vitals before coffee.',
  },
  {
    id: 'art-retro-cassette',
    sku: 'RB-ST-007',
    title: 'Analog Cassette Mixtape Holographic Sticker',
    artistId: 'artist_grid_pulse',
    artistName: 'GridPulse',
    category: 'Stickers',
    price: 5.0,
    currency: 'USD',
    accentColor: '#ca8a04',
    badge: 'Holographic',
    description: 'Iridescent UV-coated vinyl decal with crisp kiss-cut edges.',
  },
  {
    id: 'art-brutalist-bauhaus',
    sku: 'RB-PS-008',
    title: 'Bauhaus Kinetic Shapes Poster',
    artistId: 'artist_forma_haus',
    artistName: 'FormaHaus',
    category: 'Posters',
    price: 24.0,
    currency: 'USD',
    accentColor: '#dc2626',
    badge: 'Limited Run',
    description: 'Bold geometric exhibition print designed for studio walls.',
  },
];

export function getProductById(id: string): CatalogProduct | undefined {
  return CATALOG_PRODUCTS.find((p) => p.id === id);
}
