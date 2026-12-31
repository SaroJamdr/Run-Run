export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Lane = -1 | 0 | 1;

export type TimeMode = 'auto' | 'day' | 'sunset' | 'night';

export type BiomeId = 'gully' | 'bazaar' | 'monsoon' | 'festival';

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  minDistance: number;
  accent: string;
}

export const BIOMES: BiomeConfig[] = [
  { id: 'gully', name: 'Sunny Gully', minDistance: 0, accent: '#FB923C' },
  { id: 'bazaar', name: 'Spice Bazaar', minDistance: 250, accent: '#F59E0B' },
  { id: 'monsoon', name: 'Monsoon Rain', minDistance: 600, accent: '#38BDF8' },
  { id: 'festival', name: 'Festival Night', minDistance: 1000, accent: '#E879F9' },
];

export type ScenarioId = 'city' | 'village' | 'jungle' | 'lakeside' | 'bridge' | 'hillside';

export interface ScenarioConfig {
  id: ScenarioId;
  name: string;
  accent: string;
}

export const SCENARIOS: ScenarioConfig[] = [
  { id: 'city', name: 'Old City', accent: '#FB923C' },
  { id: 'village', name: 'Village Lane', accent: '#F59E0B' },
  { id: 'jungle', name: 'Jungle Trail', accent: '#22C55E' },
  { id: 'lakeside', name: 'Lakeside Drive', accent: '#38BDF8' },
  { id: 'bridge', name: 'River Bridge', accent: '#60A5FA' },
  { id: 'hillside', name: 'Hillside Town', accent: '#F472B6' },
];

export type OutfitId =
  | 'orange'
  | 'mint'
  | 'cobalt'
  | 'crimson'
  | 'berry'
  | 'neon'
  | 'sunset'
  | 'cyber'
  | 'gold';

export type AccessoryId = 'none' | 'headband' | 'cap' | 'scarf' | 'headphones' | 'crown';

export interface AccessoryConfig {
  id: AccessoryId;
  name: string;
  shortLabel: string;
  unlockDay?: number;
  price?: number;
}

export const ACCESSORIES: AccessoryConfig[] = [
  { id: 'none', name: 'Classic', shortLabel: 'None' },
  { id: 'headband', name: 'Pro Headband', shortLabel: 'Band', unlockDay: 2, price: 150 },
  { id: 'headphones', name: 'Street Beats', shortLabel: 'Phones', price: 200 },
  { id: 'cap', name: 'Street Cap', shortLabel: 'Cap', unlockDay: 4, price: 250 },
  { id: 'scarf', name: 'Wind Scarf', shortLabel: 'Scarf', unlockDay: 6, price: 350 },
  { id: 'crown', name: 'Gully Crown', shortLabel: 'Crown', price: 500 },
];

export interface OutfitConfig {
  id: OutfitId;
  name: string;
  hoodieLight: string;
  hoodieMain: string;
  hoodieDark: string;
  hoodieShadow: string;
  rimHighlight: string;
  pantsLeft: string;
  pantsRight: string;
  shoeAccent: string;
  packLight: string;
  packMain: string;
  packDark: string;
  packPocket: string;
  strapColor: string;
  buckleColor: string;
  bottleColor: string;
  swatch: string;
  unlockDay?: number;
  price?: number;
}

export const OUTFITS: OutfitConfig[] = [
  {
    id: 'orange',
    name: 'Orange',
    hoodieLight: '#FB923C',
    hoodieMain: '#F97316',
    hoodieDark: '#EA580C',
    hoodieShadow: '#C2410C',
    rimHighlight: 'rgba(255, 237, 213, 0.72)',
    pantsLeft: '#1E293B',
    pantsRight: '#263449',
    shoeAccent: '#F97316',
    packLight: '#2563EB',
    packMain: '#1E3A8A',
    packDark: '#172554',
    packPocket: '#0F2354',
    strapColor: '#F59E0B',
    buckleColor: '#FEF08A',
    bottleColor: '#38BDF8',
    swatch: '#F97316',
  },
  {
    id: 'mint',
    name: 'Mint',
    hoodieLight: '#34D399',
    hoodieMain: '#10B981',
    hoodieDark: '#059669',
    hoodieShadow: '#047857',
    rimHighlight: 'rgba(209, 250, 229, 0.72)',
    pantsLeft: '#1F2937',
    pantsRight: '#334155',
    shoeAccent: '#10B981',
    packLight: '#475569',
    packMain: '#334155',
    packDark: '#1E293B',
    packPocket: '#0F172A',
    strapColor: '#A3E635',
    buckleColor: '#ECFCCB',
    bottleColor: '#FDE047',
    swatch: '#10B981',
  },
  {
    id: 'cobalt',
    name: 'Cobalt',
    hoodieLight: '#60A5FA',
    hoodieMain: '#2563EB',
    hoodieDark: '#1D4ED8',
    hoodieShadow: '#1E40AF',
    rimHighlight: 'rgba(219, 234, 254, 0.72)',
    pantsLeft: '#18181B',
    pantsRight: '#27272A',
    shoeAccent: '#3B82F6',
    packLight: '#FACC15',
    packMain: '#EAB308',
    packDark: '#CA8A04',
    packPocket: '#A16207',
    strapColor: '#1E293B',
    buckleColor: '#F8FAFC',
    bottleColor: '#FB7185',
    swatch: '#2563EB',
  },
  {
    id: 'crimson',
    name: 'Crimson',
    hoodieLight: '#F87171',
    hoodieMain: '#DC2626',
    hoodieDark: '#B91C1C',
    hoodieShadow: '#991B1B',
    rimHighlight: 'rgba(254, 226, 226, 0.72)',
    pantsLeft: '#1E293B',
    pantsRight: '#293548',
    shoeAccent: '#EF4444',
    packLight: '#52525B',
    packMain: '#3F3F46',
    packDark: '#27272A',
    packPocket: '#18181B',
    strapColor: '#FDE68A',
    buckleColor: '#FFFFFF',
    bottleColor: '#38BDF8',
    swatch: '#DC2626',
  },
  {
    id: 'berry',
    name: 'Berry',
    hoodieLight: '#C084FC',
    hoodieMain: '#9333EA',
    hoodieDark: '#7E22CE',
    hoodieShadow: '#6B21A8',
    rimHighlight: 'rgba(243, 232, 255, 0.72)',
    pantsLeft: '#172554',
    pantsRight: '#1E293B',
    shoeAccent: '#A855F7',
    packLight: '#FB7185',
    packMain: '#E11D48',
    packDark: '#9F1239',
    packPocket: '#881337',
    strapColor: '#FDE68A',
    buckleColor: '#FEF9C3',
    bottleColor: '#67E8F9',
    swatch: '#9333EA',
  },
  {
    id: 'neon',
    name: 'Neon',
    hoodieLight: '#BEF264',
    hoodieMain: '#84CC16',
    hoodieDark: '#65A30D',
    hoodieShadow: '#4D7C0F',
    rimHighlight: 'rgba(236, 252, 203, 0.85)',
    pantsLeft: '#0F172A',
    pantsRight: '#1E293B',
    shoeAccent: '#A3E635',
    packLight: '#334155',
    packMain: '#1E293B',
    packDark: '#0F172A',
    packPocket: '#020617',
    strapColor: '#A3E635',
    buckleColor: '#ECFCCB',
    bottleColor: '#22D3EE',
    swatch: '#84CC16',
    price: 300,
  },
  {
    id: 'sunset',
    name: 'Sunset',
    hoodieLight: '#FDBA74',
    hoodieMain: '#FB7185',
    hoodieDark: '#E11D48',
    hoodieShadow: '#9F1239',
    rimHighlight: 'rgba(255, 237, 213, 0.8)',
    pantsLeft: '#1E293B',
    pantsRight: '#334155',
    shoeAccent: '#FBBF24',
    packLight: '#2DD4BF',
    packMain: '#0D9488',
    packDark: '#115E59',
    packPocket: '#134E4A',
    strapColor: '#FDE68A',
    buckleColor: '#FFFFFF',
    bottleColor: '#FB7185',
    swatch: '#FB7185',
    unlockDay: 3,
    price: 250,
  },
  {
    id: 'cyber',
    name: 'Cyber',
    hoodieLight: '#67E8F9',
    hoodieMain: '#06B6D4',
    hoodieDark: '#0E7490',
    hoodieShadow: '#155E75',
    rimHighlight: 'rgba(207, 250, 254, 0.85)',
    pantsLeft: '#0F172A',
    pantsRight: '#1E293B',
    shoeAccent: '#22D3EE',
    packLight: '#FBBF24',
    packMain: '#F59E0B',
    packDark: '#B45309',
    packPocket: '#78350F',
    strapColor: '#67E8F9',
    buckleColor: '#FFFFFF',
    bottleColor: '#A78BFA',
    swatch: '#06B6D4',
    unlockDay: 5,
    price: 400,
  },
  {
    id: 'gold',
    name: 'Gold Champion',
    hoodieLight: '#FEF08A',
    hoodieMain: '#F59E0B',
    hoodieDark: '#D97706',
    hoodieShadow: '#92400E',
    rimHighlight: 'rgba(255, 251, 235, 0.92)',
    pantsLeft: '#18181B',
    pantsRight: '#27272A',
    shoeAccent: '#FACC15',
    packLight: '#52525B',
    packMain: '#18181B',
    packDark: '#09090B',
    packPocket: '#09090B',
    strapColor: '#FACC15',
    buckleColor: '#FEF9C3',
    bottleColor: '#FDE047',
    swatch: '#F59E0B',
    unlockDay: 7,
    price: 600,
  },
];

export interface DailyReward {
  day: number; // 1..7
  coins: number;
  outfitId?: OutfitId;
  accessoryId?: AccessoryId;
  cosmeticLabel?: string;
}

export const DAILY_REWARDS: DailyReward[] = [
  { day: 1, coins: 50 },
  { day: 2, coins: 75, accessoryId: 'headband', cosmeticLabel: 'Pro Headband' },
  { day: 3, coins: 100, outfitId: 'sunset', cosmeticLabel: 'Sunset Hoodie' },
  { day: 4, coins: 125, accessoryId: 'cap', cosmeticLabel: 'Street Cap' },
  { day: 5, coins: 175, outfitId: 'cyber', cosmeticLabel: 'Cyber Hoodie' },
  { day: 6, coins: 225, accessoryId: 'scarf', cosmeticLabel: 'Wind Scarf' },
  { day: 7, coins: 350, outfitId: 'gold', cosmeticLabel: 'Gold Champion' },
];

export interface StreakSnapshot {
  currentStreak: number;
  longestStreak: number;
  lastClaimDate: string | null; // YYYY-MM-DD local date
  cycleDay: number;             // 0..7 claimed days in current cycle
  canClaimToday: boolean;
  nextClaimDay: number;         // 1..7 reward slot ready to claim today (or next)
  unlockedOutfits: OutfitId[];
  unlockedAccessories: AccessoryId[];
}

export function getOutfitById(id: OutfitId): OutfitConfig {
  return OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];
}

export type ObstacleKind =
  | 'barrier_low'   // Red/white striped road sawhorse (jumpable)
  | 'drum_low'      // Yellow/charcoal hazard drum pair (jumpable)
  | 'crate_tall'    // Stacked cedar/steel shipping crate (must dodge)
  | 'cart_tall'     // Street box barricade / delivery stall (must dodge)
  | 'auto_rickshaw' // Classic green-yellow Indian auto-rickshaw (must dodge)
  | 'auto_moving'   // Moving oncoming auto-rickshaw that can shift lanes with turn indicator!
  | 'chai_stall'    // Wooden chai tapri cart with kettle & canopy (must dodge)
  | 'van_moving'    // Oncoming compact delivery van with headlights (must dodge)
  | 'sign_high'     // Overhead signboard crossbar (slide under or dodge)
  | 'awning_high';  // Overhead street arch banner (slide under or dodge)

export type PowerUpType = 'magnet' | 'shield' | 'double';

export type SkillId = 'dash' | 'shockwave' | 'slowmo';

export interface SkillConfig {
  id: SkillId;
  name: string;
  shortLabel: string;
  hotkey: string;
  duration: number;
  accent: string;
  description: string;
}

export const SKILLS: SkillConfig[] = [
  {
    id: 'dash',
    name: 'Nitro Dash',
    shortLabel: 'Dash',
    hotkey: '1',
    duration: 3.2,
    accent: '#FB923C',
    description: 'Rocket sprint that smashes obstacles & grabs coins',
  },
  {
    id: 'shockwave',
    name: 'Shockwave',
    shortLabel: 'Blast',
    hotkey: '2',
    duration: 0.9,
    accent: '#22D3EE',
    description: 'Blasts away every obstacle ahead in all 3 lanes',
  },
  {
    id: 'slowmo',
    name: 'Slow-Mo',
    shortLabel: 'Slow',
    hotkey: '3',
    duration: 4.2,
    accent: '#A78BFA',
    description: 'Slows traffic while keeping your reflexes full speed',
  },
];

export interface SkillsStatus {
  charge: number;         // 0..100
  ready: boolean;
  activeSkill: SkillId | null;
  activeTime: number;
  activeMax: number;
  selectedSkill: SkillId;
  usesLeft: number;
  maxUses: number;
}

export type OncomingSoundKind =
  | 'bus_horn'
  | 'truck_horn'
  | 'tractor_chug'
  | 'auto_horn'
  | 'taxi_horn'
  | 'scooter_beep'
  | 'bike_rev'
  | 'cycle_bell'
  | 'jeep_horn'
  | 'van_horn'
  | 'elephant'
  | 'rhino'
  | 'cow'
  | 'buffalo'
  | 'bullock'
  | 'yak'
  | 'dog'
  | 'goat'
  | 'deer'
  | 'horse'
  | 'goose'
  | 'boar';

export type OncomingVariant =
  // City
  | 'city_bus'
  | 'city_taxi'
  | 'city_scooter'
  | 'city_auto'
  | 'city_cow'
  | 'city_dog'
  // Village
  | 'village_bus'
  | 'village_tractor'
  | 'village_bullock'
  | 'village_cow'
  | 'village_buffalo'
  | 'village_goat'
  | 'village_cycle'
  // Jungle
  | 'jungle_bus'
  | 'jungle_elephant'
  | 'jungle_rhino'
  | 'jungle_boar'
  | 'jungle_deer'
  | 'jungle_jeep'
  // Lakeside
  | 'lakeside_bus'
  | 'lakeside_scooter'
  | 'lakeside_van'
  | 'lakeside_waterbuffalo'
  | 'lakeside_goose'
  | 'lakeside_horse'
  // Bridge
  | 'bridge_bus'
  | 'bridge_truck'
  | 'bridge_car'
  | 'bridge_bike'
  | 'bridge_auto'
  // Hillside
  | 'hill_yak'
  | 'hill_mountain_goat'
  | 'hill_horse'
  | 'hill_jeep'
  | 'hill_bus';

export interface OncomingMeta {
  label: string;
  category: 'vehicle' | 'animal';
  soundKind: OncomingSoundKind;
  jumpable?: boolean;
  height?: number;
  width?: number;
  depth?: number;
  speedOffset?: number;
}

export const ONCOMING_META: Record<OncomingVariant, OncomingMeta> = {
  city_bus: { label: 'City bus hit', category: 'vehicle', soundKind: 'bus_horn', height: 3.35, width: 0.9, depth: 3.6, speedOffset: 8.6 },
  city_taxi: { label: 'City taxi hit', category: 'vehicle', soundKind: 'taxi_horn', height: 2.3, width: 0.84, depth: 2.7, speedOffset: 8.2 },
  city_scooter: { label: 'Delivery scooter hit', category: 'vehicle', soundKind: 'scooter_beep', height: 2.45, width: 0.56, depth: 1.8, speedOffset: 9.2 },
  city_auto: { label: 'Moving auto hit', category: 'vehicle', soundKind: 'auto_horn', height: 2.75, width: 0.8, depth: 2.2, speedOffset: 7.4 },
  city_cow: { label: 'Street cow hit', category: 'animal', soundKind: 'cow', height: 2.25, width: 0.78, depth: 2.2, speedOffset: 4.4 },
  city_dog: { label: 'Stray dog hit', category: 'animal', soundKind: 'dog', jumpable: true, height: 1.12, width: 0.66, depth: 1.25, speedOffset: 7.8 },

  village_bus: { label: 'Village bus hit', category: 'vehicle', soundKind: 'bus_horn', height: 3.4, width: 0.9, depth: 3.6, speedOffset: 8.2 },
  village_tractor: { label: 'Village tractor hit', category: 'vehicle', soundKind: 'tractor_chug', height: 3.15, width: 0.9, depth: 3.2, speedOffset: 7.4 },
  village_bullock: { label: 'Bullock cart hit', category: 'animal', soundKind: 'bullock', height: 2.65, width: 0.92, depth: 3.0, speedOffset: 4.8 },
  village_cow: { label: 'Farm cow hit', category: 'animal', soundKind: 'cow', height: 2.25, width: 0.78, depth: 2.2, speedOffset: 4.2 },
  village_buffalo: { label: 'Buffalo hit', category: 'animal', soundKind: 'buffalo', height: 2.4, width: 0.84, depth: 2.4, speedOffset: 5.0 },
  village_goat: { label: 'Goat hit', category: 'animal', soundKind: 'goat', jumpable: true, height: 1.18, width: 0.62, depth: 1.2, speedOffset: 6.4 },
  village_cycle: { label: 'Village cyclist hit', category: 'vehicle', soundKind: 'cycle_bell', height: 2.45, width: 0.56, depth: 1.7, speedOffset: 6.8 },

  jungle_bus: { label: 'Safari tour bus hit', category: 'vehicle', soundKind: 'bus_horn', height: 3.3, width: 0.9, depth: 3.5, speedOffset: 8.0 },
  jungle_elephant: { label: 'Charging elephant hit', category: 'animal', soundKind: 'elephant', height: 3.5, width: 0.96, depth: 3.2, speedOffset: 6.2 },
  jungle_rhino: { label: 'Wild rhino hit', category: 'animal', soundKind: 'rhino', height: 2.55, width: 0.88, depth: 2.8, speedOffset: 7.6 },
  jungle_boar: { label: 'Wild boar hit', category: 'animal', soundKind: 'boar', jumpable: true, height: 1.16, width: 0.68, depth: 1.4, speedOffset: 8.4 },
  jungle_deer: { label: 'Spotted deer hit', category: 'animal', soundKind: 'deer', height: 2.35, width: 0.64, depth: 1.9, speedOffset: 8.8 },
  jungle_jeep: { label: 'Safari jeep hit', category: 'vehicle', soundKind: 'jeep_horn', height: 2.65, width: 0.86, depth: 2.8, speedOffset: 8.6 },

  lakeside_bus: { label: 'Coastal coach bus hit', category: 'vehicle', soundKind: 'bus_horn', height: 3.35, width: 0.9, depth: 3.6, speedOffset: 8.6 },
  lakeside_scooter: { label: 'Coastal scooter hit', category: 'vehicle', soundKind: 'scooter_beep', height: 2.45, width: 0.56, depth: 1.8, speedOffset: 9.0 },
  lakeside_van: { label: 'Coastal van hit', category: 'vehicle', soundKind: 'van_horn', height: 2.95, width: 0.86, depth: 2.9, speedOffset: 8.0 },
  lakeside_waterbuffalo: { label: 'Water buffalo hit', category: 'animal', soundKind: 'buffalo', height: 2.4, width: 0.84, depth: 2.5, speedOffset: 5.0 },
  lakeside_goose: { label: 'Flock of geese hit', category: 'animal', soundKind: 'goose', jumpable: true, height: 1.1, width: 0.74, depth: 1.25, speedOffset: 6.5 },
  lakeside_horse: { label: 'Shoreline horse hit', category: 'animal', soundKind: 'horse', height: 2.65, width: 0.7, depth: 2.3, speedOffset: 8.4 },

  bridge_bus: { label: 'Express bus hit', category: 'vehicle', soundKind: 'bus_horn', height: 3.4, width: 0.9, depth: 3.7, speedOffset: 9.2 },
  bridge_truck: { label: 'Cargo truck hit', category: 'vehicle', soundKind: 'truck_horn', height: 3.45, width: 0.92, depth: 3.8, speedOffset: 8.4 },
  bridge_car: { label: 'Bridge sedan hit', category: 'vehicle', soundKind: 'taxi_horn', height: 2.25, width: 0.84, depth: 2.7, speedOffset: 9.4 },
  bridge_bike: { label: 'Sport bike hit', category: 'vehicle', soundKind: 'bike_rev', height: 2.42, width: 0.54, depth: 1.8, speedOffset: 10.2 },
  bridge_auto: { label: 'Bridge auto hit', category: 'vehicle', soundKind: 'auto_horn', height: 2.75, width: 0.8, depth: 2.2, speedOffset: 7.6 },

  hill_yak: { label: 'Mountain yak hit', category: 'animal', soundKind: 'yak', height: 2.6, width: 0.86, depth: 2.4, speedOffset: 5.6 },
  hill_mountain_goat: { label: 'Mountain goat hit', category: 'animal', soundKind: 'goat', jumpable: true, height: 1.22, width: 0.62, depth: 1.25, speedOffset: 7.4 },
  hill_horse: { label: 'Hill pony hit', category: 'animal', soundKind: 'horse', height: 2.55, width: 0.68, depth: 2.2, speedOffset: 7.8 },
  hill_jeep: { label: 'Mountain jeep hit', category: 'vehicle', soundKind: 'jeep_horn', height: 2.68, width: 0.86, depth: 2.8, speedOffset: 8.4 },
  hill_bus: { label: 'Hill bus hit', category: 'vehicle', soundKind: 'bus_horn', height: 3.3, width: 0.9, depth: 3.5, speedOffset: 7.8 },
};

export const ONCOMING_BY_SCENARIO: Record<ScenarioId, { light: OncomingVariant[]; heavy: OncomingVariant[] }> = {
  city: {
    light: ['city_scooter', 'city_auto', 'city_dog', 'city_taxi'],
    heavy: ['city_bus', 'city_bus', 'city_taxi', 'city_cow'],
  },
  village: {
    light: ['village_cycle', 'village_goat', 'village_cow'],
    heavy: ['village_bus', 'village_tractor', 'village_bullock', 'village_buffalo'],
  },
  jungle: {
    light: ['jungle_deer', 'jungle_boar', 'jungle_jeep'],
    heavy: ['jungle_elephant', 'jungle_bus', 'jungle_rhino', 'jungle_jeep'],
  },
  lakeside: {
    light: ['lakeside_scooter', 'lakeside_goose', 'lakeside_horse'],
    heavy: ['lakeside_bus', 'lakeside_van', 'lakeside_waterbuffalo', 'lakeside_horse'],
  },
  bridge: {
    light: ['bridge_bike', 'bridge_auto', 'bridge_car'],
    heavy: ['bridge_bus', 'bridge_bus', 'bridge_truck', 'bridge_car'],
  },
  hillside: {
    light: ['hill_mountain_goat', 'hill_horse', 'hill_jeep'],
    heavy: ['hill_bus', 'hill_yak', 'hill_jeep'],
  },
};

export interface Obstacle {
  id: number;
  lane: Lane;
  z: number;          // Distance ahead of camera plane (player is at z = PLAYER_Z)
  kind: ObstacleKind;
  jumpable: boolean;
  slideable: boolean;
  clearanceBottom: number; // Bottom height of overhead beam above road (for slideable obstacles)
  height: number;     // Top height in world units
  width: number;      // Fraction of lane width
  depth: number;      // World z depth
  accent: string;
  speedOffset: number; // Extra forward approach speed (for moving obstacles)
  smoothX?: number;    // Smooth visual/collision lane position for weaving traffic
  targetLane?: Lane;   // Target lane when moving traffic shifts lanes
  shiftStartZ?: number;// Z distance at which turn signal starts blinking before shifting
  honked?: boolean;    // Whether horn/animal cue already fired for this approaching hazard
  scenario?: ScenarioId;// Environment theme active when spawned so obstacles stay visually consistent
  variant?: OncomingVariant; // Specific oncoming vehicle or animal for moving hazards
  nearMissAwarded: boolean;
  shattered: boolean;
}

export interface PowerUp {
  id: number;
  lane: Lane;
  z: number;
  y: number;
  type: PowerUpType;
  collected: boolean;
  collectAnim: number;
}

export interface BoostPad {
  id: number;
  lane: Lane;
  z: number;
  length: number;
  triggered: boolean;
}

export interface Coin {
  id: number;
  lane: Lane;
  x: number;          // Smooth world x in lane units (supports magnet pull!)
  z: number;
  y: number;          // Height above ground in world units
  collected: boolean;
  collectAnim: number;
}

export interface FloatingText {
  id: number;
  x: number;          // World x in lane units
  y: number;          // World y
  z: number;          // World z
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Particle {
  x: number;          // World x (lane coords)
  y: number;          // World y
  z: number;          // World z
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'spark' | 'dust';
}

export interface SceneryProp {
  id: number;
  side: -1 | 1;
  z: number;
  kind:
    | 'building'
    | 'tree'
    | 'lamp'
    | 'billboard'
    | 'hut'
    | 'haystack'
    | 'fence'
    | 'palm'
    | 'rock'
    | 'bamboo'
    | 'pavilion'
    | 'bridge_arch'
    | 'hill_house'
    | 'pine'
    | 'boat';
  height: number;
  width: number;
  depth: number;
  color: string;
  trimColor: string;
  windowRows: number;
  windowCols: number;
  seed: number;
}

export interface Cloud {
  x: number;          // Normalized 0..1 screen x
  y: number;          // Normalized 0..0.38 screen y
  scale: number;
  speed: number;
  opacity: number;
}

export interface Star {
  x: number;
  y: number;
  size: number;
  twinkleOffset: number;
}

export interface PlayerState {
  targetLane: Lane;
  x: number;          // Smooth world x (-1..1 in lane units)
  vx: number;         // Lane switch velocity for tilt/lean
  y: number;          // Height above ground (world units)
  vy: number;         // Vertical velocity
  isGrounded: boolean;
  isSliding: boolean;
  slideTimer: number; // Remaining slide duration
  runCycle: number;   // Continuous stride phase (radians)
  jumpBuffer: number; // Input buffer seconds for crisp jumping
  coyoteTime: number; // Small grace window
  tilt: number;       // Banking angle when switching lanes
  squash: number;     // Landing/jump squash-and-stretch factor (-1..1)
  crashTimer: number; // Seconds since crash
  crashReason: ObstacleKind | null;
  crashVariant: OncomingVariant | null;
  invulnTimer: number; // Brief blink after shield breaks
  boostTimer: number;  // Turbo surge after hitting a jump/boost pad
}

export interface ActivePowerUpStatus {
  magnetTime: number;
  magnetMax: number;
  doubleTime: number;
  doubleMax: number;
  hasShield: boolean;
}

export interface StartHint {
  kind: 'lane' | 'jump' | 'slide' | 'dodge';
  title: string;
  action: string;
}

export type AchievementCategory = 'distance' | 'near_miss' | 'coins' | 'mastery';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'diamond';

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  tier: AchievementTier;
  target: number;
  current: number;
  rewardCoins: number;
  unit?: string;
  unlocked: boolean;
  claimed: boolean;
}

export interface AchievementToast {
  id: string;
  title: string;
  tier: AchievementTier;
  rewardCoins: number;
  nonce: number;
}

export interface AchievementSnapshot {
  unlockedCount: number;
  totalCount: number;
  unclaimedCount: number;
  lifetimeDistance: number;
  lifetimeCoinsEarned: number;
  lifetimeNearMisses: number;
  items: AchievementItem[];
}

export type MissionMetric =
  | 'run_distance'
  | 'total_distance'
  | 'coins'
  | 'near_miss'
  | 'jumps'
  | 'slides'
  | 'combo'
  | 'runs';

export interface DailyMissionItem {
  id: string;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  current: number;
  rewardCoins: number;
  unit?: string;
  completed: boolean;
  claimed: boolean;
}

export interface DailyMissionsSnapshot {
  date: string;
  unclaimedCount: number;
  completedCount: number;
  items: DailyMissionItem[];
}

export interface MemeCaption {
  text: string;
  mood: 'crash' | 'gameover' | 'hype' | 'save' | 'biome';
  nonce: number;
}

export interface HudSnapshot {
  state: GameState;
  score: number;
  distance: number;
  coins: number;
  bestScore: number;
  bestDistance: number;
  totalCoins: number;
  isNewBest: boolean;
  canRevive: boolean;
  revivedThisRun: boolean;
  reviveCost: number;
  speedPct: number;
  crashReason: ObstacleKind | null;
  crashVariant: OncomingVariant | null;
  combo: number;
  comboProgress: number; // 0..1 remaining time bar
  nearMissCount: number;
  powerUps: ActivePowerUpStatus;
  skills: SkillsStatus;
  timeMode: TimeMode;
  biomeId: BiomeId;
  scenarioId: ScenarioId;
  outfitId: OutfitId;
  accessoryId: AccessoryId;
  milestoneBanner: string | null;
  startHint: StartHint | null;
  crashMeme: string | null;
  gameOverMeme: string | null;
  memeCaption: MemeCaption | null;
  memesEnabled: boolean;
  streak: StreakSnapshot;
  achievements: AchievementSnapshot;
  achievementToast: AchievementToast | null;
  runBadgesUnlocked: number;
  missions: DailyMissionsSnapshot;
  runMissionsCompleted: number;
}

export interface SpeedTier {
  distance: number;
  speed: number;
  label: string;
}

export const SPEED_TIERS: SpeedTier[] = [
  { distance: 0, speed: 13.5, label: 'Start' },
  { distance: 100, speed: 15.8, label: '100m' },
  { distance: 200, speed: 18.2, label: '200m' },
  { distance: 500, speed: 21.0, label: '500m' },
  { distance: 1000, speed: 24.2, label: '1km' },
  { distance: 2000, speed: 27.8, label: '2km' },
  { distance: 5000, speed: 31.5, label: '5km' },
  { distance: 10000, speed: 35.0, label: '10km' },
];

export const WORLD = {
  LANE_WIDTH: 2.35,         // World units between lane centers
  ROAD_HALF_WIDTH: 3.85,    // Total road half width including shoulders
  PLAYER_Z: 4.5,            // Player depth from camera
  SPAWN_Z: 96,              // Far horizon spawn z
  DESPAWN_Z: -3,            // Behind camera cleanup
  BASE_SPEED: 13.5,         // Relaxed, beginner-friendly starting speed
  MAX_SPEED: 36,            // Balanced, fun top speed
  GRAVITY: 42,              // Snappy arcade gravity
  JUMP_VELOCITY: 15.6,      // High clean jump over low obstacles
  BOOST_JUMP_VELOCITY: 20.0,// Springy turbo jump from boost pads
  FAST_DROP_VELOCITY: -28,  // Snappy downward dive into slide
  SLIDE_DURATION: 0.72,     // Comfortable duck/slide window
  LANE_LERP_SPEED: 15.0,    // Crisp lane switching responsiveness
  MAX_JUMP_HEIGHT: 2.9,     // Approx v^2 / 2g
  MAGNET_DURATION: 7.5,
  DOUBLE_DURATION: 8.5,
  COMBO_DURATION: 4.5,
  SKILL_DASH_DURATION: 3.2,
  SKILL_SHOCKWAVE_DURATION: 0.9,
  SKILL_SLOWMO_DURATION: 4.2,
  SKILL_SHOCKWAVE_RANGE: 42,
  SKILL_MAX_USES_PER_RUN: 2,
  STORAGE_BEST_KEY: 'gully_dash_best_score_v1',
  STORAGE_BEST_DIST_KEY: 'gully_dash_best_dist_v1',
  STORAGE_TOTAL_COINS_KEY: 'gully_dash_total_coins_v1',
  STORAGE_TIME_MODE_KEY: 'gully_dash_time_mode_v1',
  STORAGE_OUTFIT_KEY: 'gully_dash_outfit_v1',
  STORAGE_ACCESSORY_KEY: 'gully_dash_accessory_v1',
  STORAGE_STREAK_KEY: 'gully_dash_streak_v1',
  STORAGE_ACHIEVEMENTS_KEY: 'gully_dash_achievements_v1',
  STORAGE_MISSIONS_KEY: 'gully_dash_missions_v1',
  STORAGE_MEMES_ENABLED_KEY: 'gully_dash_memes_enabled_v1',
  STORAGE_MUSIC_VOLUME_KEY: 'gully_dash_music_volume_v1',
  STORAGE_SFX_VOLUME_KEY: 'gully_dash_sfx_volume_v1',
  SCENARIO_SEGMENT_METERS: 220,
  STORAGE_LAST_SCENARIO_KEY: 'gully_dash_last_scenario_v1',
  REVIVE_COST: 100,
} as const;
