// src/lib/catalog.ts — Products, options and indicative pricing for an aanvraag.
// Shared by the AanvraagWizard (client) and POST /api/orders (server), so the
// total shown to the customer is the total that is stored.

export type ProductId = 'feesttaart' | 'koekjes' | 'mini-gebak' | KerstProductId;
export type KerstProductId = 'kransekage-groot' | 'kransekage-medium';

export interface Option { value: string; label: string; hint?: string }

export interface AanvraagItem {
  product: ProductId;
  event?: string;
  persons?: string;
  flavor?: string;
  topper?: string;
  miniType?: string;
  quantity?: number;
  allergies?: string;
  message?: string;
  /** R2 key of an uploaded example photo (see /api/uploads) */
  image?: string;
  /** Small data-URL thumbnail, only kept client-side for the draft */
  imagePreview?: string;
}

// ── Prices ───────────────────────────────────────────────────────────────
// Every price lives in PRICES. DEFAULT_PRICES are the client's price list; the owner changes them in
// Admin → Prijzen (stored in app_settings['prices'], src/lib/prices.ts). The server applies the stored
// prices before each request (middleware) and passes them to the order form, which applies them in the
// browser too, so the price the customer sees is the price that is stored.

export interface Prices {
  /** Feesttaart: 8 persons, 1 layer */
  cakeBase: number;
  /** Feesttaart: per extra person */
  cakePerPerson: number;
  /** Stacking fee (dowels, boards, heavier box, stacking work) for 2 and 3 layers */
  stack2: number;
  stack3: number;
  /** Deposit: 8–14 p., 16–26 p., from 28 p. */
  deposit1: number;
  deposit2: number;
  deposit3: number;
  /** Flavour surcharge per person, categories 1–3 */
  cat1: number;
  cat2: number;
  cat3: number;
  /** Per decorated cookie */
  koekje: number;
  /** Per cupcake / per mini cupcake */
  cupcake: number;
  miniCupcake: number;
  /** Kerstcollectie, per taart */
  kransekageGroot: number;
  kransekageMedium: number;
}

export const DEFAULT_PRICES: Prices = {
  cakeBase: 88, cakePerPerson: 6, stack2: 15, stack3: 30,
  deposit1: 50, deposit2: 75, deposit3: 100,
  cat1: 0.6, cat2: 1.2, cat3: 1.8,
  koekje: 4.5,
  // Client, 16 dec 2026: cupcakes from €39,60 for 12 (per 6 more), mini cupcakes from €36 for 24 (per 12 more)
  cupcake: 3.3, miniCupcake: 1.5,
  kransekageGroot: 75, kransekageMedium: 26,
};

export const PRICES: Prices = { ...DEFAULT_PRICES };

/** Keeps only known keys with a sane amount (0–5000, rounded to cents); the rest falls back to the default. */
export function cleanPrices(raw: unknown): Prices {
  const out: Prices = { ...DEFAULT_PRICES };
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(DEFAULT_PRICES) as Array<keyof Prices>) {
      const v = Number((raw as Record<string, unknown>)[key]);
      if ((raw as Record<string, unknown>)[key] !== '' && (raw as Record<string, unknown>)[key] != null && Number.isFinite(v) && v >= 0 && v <= 5000) out[key] = Math.round(v * 100) / 100;
    }
  }
  return out;
}

/** Short Dutch price: €88, €4,50 */
export const euroShort = (n: number) => '€' + (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ','));

export const PRODUCTS: Array<{ id: ProductId; name: string; tagline: string; image: string; icon: string; from: string }> = [
  { id: 'feesttaart', name: 'Feesttaart', tagline: 'Luchtige biscuit met verse room & mascarpone, vanaf 8 personen', image: '/images/cards/trouwtaart-640.webp', icon: 'fa-cake-candles', from: '' },
  { id: 'koekjes', name: 'Koekjes', tagline: 'Prachtig versierd, vanaf 24 stuks', image: '/images/cards/koekjes-640.webp', icon: 'fa-cookie-bite', from: '' },
  { id: 'mini-gebak', name: 'Mini-gebak', tagline: 'Cupcakes & mini cupcakes', image: '/images/cards/cupcakes-640.webp', icon: 'fa-cookie', from: '' },
];

// ── Kerstcollectie (seasonal order form) ────────────────────────────────
// A short form instead of the full aanvraag: the customer only picks the kransekage
// (large or medium) and how many. Which form /aanvraag shows is switched in
// Admin → Instellingen → Bestelformulier (src/lib/orderForm.ts).
// Prices, ordering deadline and pickup moment: client, dec 2026.

export interface KerstProduct {
  id: KerstProductId; name: string; tagline: string; image: string; icon: string;
  /** Price per piece */
  price: number;
  /** Square JPG for e-mails (mail apps don't all show WebP), served from the site */
  emailImage: string;
  /** e.g. "30–34 porties", shown on the card and in the summary */
  portions: string;
  qty: { min: number; step: number; max: number };
  /** Word after the number in the quantity picker */
  unit: string;
}

export const KERST_PRODUCTS: KerstProduct[] = [
  { id: 'kransekage-groot', name: 'Kransekage groot', tagline: 'De feestelijke kransekage-toren · 30–34 porties', image: '/images/cards/kransekage-groot-640.webp', icon: 'fa-cake-candles',
    emailImage: '/images/cards/kransekage-groot-email.jpg', price: DEFAULT_PRICES.kransekageGroot, portions: '30–34 porties', qty: { min: 1, step: 1, max: 10 }, unit: 'taart' },
  { id: 'kransekage-medium', name: 'Kransekage medium', tagline: 'Dezelfde lekkernij, kleiner · 8–10 porties', image: '/images/cards/kransekage-medium-640.webp?v=3', icon: 'fa-cake-candles',
    emailImage: '/images/cards/kransekage-medium-email.jpg?v=2', price: DEFAULT_PRICES.kransekageMedium, portions: '8–10 porties', qty: { min: 1, step: 1, max: 10 }, unit: 'taart' },
];

/** Ordering closes after `orderUntil` (inclusive, Belgian time); pickup on `pickupDate` at
 *  one of `pickupTimes` (no other pickup moments). */
/** Shown above the kransekage choices in the kerst form (AanvraagWizard.svelte) */
export const KERST_INTRO = {
  title: 'Noorse Kransekake (Feestelijke Amandeltoren)',
  text: 'Een echte Scandinavische traditie voor op jouw feesttafel! Onze ambachtelijke Kransekake bestaat uit gestapelde ringen van rijk amandeldeeg, afgewerkt met sierlijk wit glazuur. Krokant vanbuiten, heerlijk ‘chewy’ vanbinnen en van nature glutenvrij en lactosevrij. Ideaal om samen stukjes van af te breken bij de koffie, als dessert of bij het glas champagne op oudejaarsavond.',
  badges: ['Glutenvrij', 'Lactosevrij'],
  shelfLife: 'Ten minste houdbaar tot 5 weken na aankoopdatum.',
};

export const KERST = {
  orderUntil: '2026-12-20',
  orderUntilLabel: 'zondag 20 december',
  orderUntilShort: '20/12',
  pickupDate: '2026-12-24',
  pickupLabel: 'donderdag 24 december',
  pickupShort: '24/12',
  pickupTimes: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30'],
};

/** Today's date (YYYY-MM-DD) in Belgium. */
export function todayBrussels(now = new Date()): string {
  return now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' });
}

/** A kerst slot is half an hour: '11:30' → '11:30–12:00'. The order stores the start time. */
export function kerstSlotLabel(start: string): string {
  const [h, m] = start.split(':').map(Number);
  const end = h * 60 + m + 30;
  return `${start}–${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
}

export function kerstOrderingOpen(now = new Date()): boolean {
  return todayBrussels(now) <= KERST.orderUntil;
}

export const kerstProduct = (id: string) => KERST_PRODUCTS.find(p => p.id === id);

export const EVENTS: Option[] = [
  { value: 'verjaardag', label: 'Verjaardag' },
  { value: 'jubileum', label: 'Jubileum' },
  { value: 'huwelijk', label: 'Huwelijk' },
  { value: 'communie', label: 'Communie' },
  { value: 'doopsel', label: 'Doopsel' },
  { value: 'babyshower', label: 'Baby shower' },
  { value: 'anders', label: 'Anders' },
];

// ── Feesttaart pricing (client's "Menukaart & Tarieven", nov 2026; amounts in PRICES) ──
// Linear base: cakeBase for 8 persons + cakePerPerson per extra person, plus the stacking fee
// (2 layers: the difference in the original price list, 20 p.: €160 → €175).
const stackingFee = (layers: 1 | 2 | 3) => (layers === 1 ? 0 : layers === 2 ? PRICES.stack2 : PRICES.stack3);
const basePrice = (persons: number, layers: 1 | 2 | 3) =>
  Math.round((PRICES.cakeBase + (persons - 8) * PRICES.cakePerPerson + stackingFee(layers)) * 100) / 100;

export interface CakeSize extends Option { persons: number; layers: 1 | 2 | 3; base: number; deposit: number }

function makeSize(persons: number, layers: 1 | 2 | 3, base: number, deposit: number): CakeSize {
  const value = layers === 1 ? String(persons) : `${persons}-${layers}lagen`;
  return { value, label: `${persons} personen`, hint: layers === 1 ? '1 laag' : `${layers} lagen`, persons, layers, base, deposit };
}

/** Deposit by persons: 8–14 p. · 16–26 p. · from 28 p. */
const depositFor = (persons: number) => (persons <= 14 ? PRICES.deposit1 : persons <= 26 ? PRICES.deposit2 : PRICES.deposit3);

// Client's answers (18 nov 2026): 1 layer up to 20 p.; 2 layers from 16 p. (16–20 the customer
// chooses); 3 layers from 36 p.; only even numbers (the customer rounds); more than 36 → e-mail.
// 36 persons: deposit €100 (confirmed). Bigger cakes are arranged by e-mail.
export const CAKE_SIZES: CakeSize[] = [
  ...[8, 10, 12, 14, 16, 18, 20].map(p => makeSize(p, 1, basePrice(p, 1), depositFor(p))),
  ...[16, 18, 20, 22, 24, 26, 28, 30, 32, 34].map(p => makeSize(p, 2, basePrice(p, 2), depositFor(p))),
  makeSize(36, 3, basePrice(36, 3), depositFor(36)),
];
export const MAX_FORM_PERSONS = 36;

export interface FlavorCategory { id: 0 | 1 | 2 | 3; name: string; surcharge: number }
export const FLAVOR_CATEGORIES: FlavorCategory[] = [
  { id: 0, name: 'Basis', surcharge: 0 },
  { id: 1, name: 'Categorie 1', surcharge: DEFAULT_PRICES.cat1 },
  { id: 2, name: 'Categorie 2', surcharge: DEFAULT_PRICES.cat2 },
  { id: 3, name: 'Categorie 3', surcharge: DEFAULT_PRICES.cat3 },
];

/** Sets the prices everywhere: PRICES, the cake sizes, flavour categories, kerst products and
 *  the "vanaf" labels. Called by the middleware (server) and the order form (browser). */
export function applyPrices(raw: unknown): void {
  Object.assign(PRICES, cleanPrices(raw));
  for (const size of CAKE_SIZES) {
    size.base = basePrice(size.persons, size.layers);
    size.deposit = depositFor(size.persons);
  }
  FLAVOR_CATEGORIES[1].surcharge = PRICES.cat1;
  FLAVOR_CATEGORIES[2].surcharge = PRICES.cat2;
  FLAVOR_CATEGORIES[3].surcharge = PRICES.cat3;
  KERST_PRODUCTS[0].price = PRICES.kransekageGroot;
  KERST_PRODUCTS[1].price = PRICES.kransekageMedium;
  const [cake, koekjes, mini] = PRODUCTS;
  cake.from = `vanaf ${euroShort(PRICES.cakeBase)}`;
  koekjes.from = `vanaf ${euroShort(PRICES.koekje)} per koekje`;
  mini.from = `vanaf ${euroShort(miniFrom().price)}`;
}

/** Price per piece of a mini-gebak type. */
export function miniUnitPrice(type: string | undefined): number {
  return type === 'mini-cupcakes' ? PRICES.miniCupcake : PRICES.cupcake;
}

/** The cheapest minimum order of mini-gebak ("vanaf €36 voor 24 mini cupcakes"). */
export function miniFrom(): { price: number; qty: number; label: string } {
  const options = MINI_TYPES.map(t => ({ price: Math.round(t.min * miniUnitPrice(t.value) * 100) / 100, qty: t.min, label: t.label.toLowerCase() }));
  return options.reduce((a, b) => (b.price < a.price ? b : a));
}

export interface CakeFlavor extends Option { category: 0 | 1 | 2 | 3; description: string }

// Red Velvet is Categorie 1 (confirmed by the client).
// A stacked cake can have a flavour per layer, stored comma-separated in `flavor`
// (bottom → top, empty = no preference). The most expensive flavour sets the surcharge for all persons.
export const CAKE_FLAVORS: CakeFlavor[] = [
  { value: 'luxe-vanille', label: 'Luxe Vanille', category: 0, description: 'Luchtige vanillebiscuit gevuld met een rijke, frisse vanillecrème van verse room en mascarpone.' },
  { value: 'vanille-aardbei', label: 'Vanille & Aardbei', category: 1, description: 'Vanillebiscuit met mascarponeroom en frisse stukjes aardbei. Buiten het seizoen wordt dit een aardbeiencompote.' },
  { value: 'vanille-lemon-curd', label: 'Vanille & Lemon Curd', category: 1, description: 'Vanillebiscuit met mascarponeroom en een frisse swirl van huisgemaakte lemon curd.' },
  { value: 'choco-cappuccino', label: 'Choco Cappuccino', category: 1, description: 'Chocoladebiscuit gevuld met een romige cappuccinomousse.' },
  { value: 'choco-sinaasappel', label: 'Choco Sinaasappel', category: 1, description: 'Chocoladebiscuit gevuld met een fluweelzachte, frisse sinaasappelcurd.' },
  { value: 'red-velvet', label: 'Classic Red Velvet', category: 1, description: 'Fluweelzachte rode biscuit gevuld met een traditionele, romige cream cheese frosting.' },
  { value: 'witte-choco-framboos', label: 'Witte Chocolade & Framboos', category: 2, description: 'Vanillebiscuit met mascarponeroom, frambozen en stukjes witte chocolade.' },
  { value: 'pina-colada', label: 'Pina Colada', category: 2, description: 'Vanillebiscuit met een tropische ananas- en kokoscurd.' },
  { value: 'botanical-strawberry', label: 'Botanical Strawberry', category: 2, description: 'Vanillebiscuit met een verfijnde lavendeltoets en aardbeien.' },
  { value: 'double-chocolate', label: 'Double Chocolate', category: 2, description: 'Intense chocoladebiscuit gevuld met een volle, romige chocolademousse.' },
  { value: 'choco-salty-caramel', label: 'Choco Salty Caramel', category: 2, description: 'Chocoladebiscuit gevuld met gezouten karamel en romige mascarpone.' },
  { value: 'pink-velvet-cava', label: 'Pink Velvet & Cava', category: 2, description: 'Roze velvetbiscuit getemperd met een luxe cavastroop, gevuld met een luchtige roze mousse en verse aardbeien (buiten het seizoen een compote).' },
  { value: 'pure-pistache', label: 'Pure Pistache', category: 3, description: 'Vanillebiscuit gevuld met een luxe mascarponeroom en 100% huisgemaakte, ambachtelijke pistachecrème.' },
  { value: 'raspberry-rose', label: 'Raspberry Rose', category: 3, description: 'Vanillebiscuit met een vulling van frambozen en een subtiele toets van rozenessence.' },
  { value: 'choco-mousse-strawberry', label: 'Choco Mousse & Strawberry', category: 3, description: 'Chocoladebiscuit met een volle chocolademousse en verse aardbeien.' },
  { value: 'choco-violette', label: 'Choco Violette', category: 3, description: 'Chocoladebiscuit gevuld met een exclusieve vulling van violette en bosvruchten.' },
];

/** Cookies: vanilla or chocolate dough; the decoration is to order (client, nov 2026). */
export const KOEKJE_FLAVORS: Option[] = [
  { value: 'vanille', label: 'Vanille' },
  { value: 'chocolade', label: 'Chocolade' },
];

/** Cupcakes / mini cupcakes: cake + filling + finish, stored as "cake|vulling|afwerking". */
export const MINI_FLAVOR_PARTS: Array<{ key: 'cake' | 'vulling' | 'afwerking'; label: string; options: Option[] }> = [
  { key: 'cake', label: 'Cake', options: [{ value: 'vanille', label: 'Vanille' }, { value: 'chocolade', label: 'Chocolade' }] },
  { key: 'vulling', label: 'Vulling', options: [{ value: 'pistache', label: 'Pistache' }, { value: 'donkere-chocolade', label: 'Donkere chocolade' }, { value: 'witte-chocolade', label: 'Witte chocolade' }, { value: 'aardbei', label: 'Aardbei' }] },
  { key: 'afwerking', label: 'Afwerking', options: [{ value: 'meringue', label: 'Meringue botercrème' }, { value: 'chocolade', label: 'Chocolade botercrème' }] },
];
export const MINI_FLAVOR_DEFAULT = MINI_FLAVOR_PARTS.map(p => p.options[0].value).join('|');

/** "vanille|pistache|meringue" → ['vanille', 'pistache', 'meringue'] when every part is valid, else null. */
export function miniFlavorParts(value: string | undefined): string[] | null {
  const parts = (value ?? '').split('|');
  if (parts.length !== MINI_FLAVOR_PARTS.length) return null;
  return parts.every((v, i) => MINI_FLAVOR_PARTS[i].options.some(o => o.value === v)) ? parts : null;
}

/** Valid flavour for a non-cake product (old values stay valid so earlier drafts/orders still work). */
function isValidOtherFlavor(product: ProductId, value: string): boolean {
  if (product === 'koekjes' && KOEKJE_FLAVORS.some(o => o.value === value)) return true;
  if (product === 'mini-gebak' && miniFlavorParts(value)) return true;
  return FLAVORS.some(o => o.value === value);
}

/** Old flavour list for koekjes and mini-gebak — kept only to label earlier orders. */
export const FLAVORS: Option[] = [
  { value: '', label: 'Geen voorkeur', hint: 'Ik adviseer je graag' },
  { value: 'vanille-bisquit-slagroom', label: 'Vanille biscuit met slagroom' },
  { value: 'vanille-bisquit-aardbei', label: 'Vanille biscuit met aardbei' },
  { value: 'chocolade-bisquit-framboos', label: 'Chocolade biscuit met framboos' },
  { value: 'redvelvet-creamcheese', label: 'Red velvet met cream cheese' },
  { value: 'anders', label: 'Anders', hint: 'vermeld bij opmerkingen' },
];

/** Print and theme decoration are included; figures and 3D cost extra, agreed beforehand. */
export const TOPPERS: Option[] = [
  { value: '', label: 'Eetbare print & thema', hint: 'inbegrepen' },
  { value: 'kunststof', label: 'Kunststof caketopper', hint: 'meerprijs' },
  { value: 'geboetseerd', label: 'Geboetseerd figuur', hint: 'meerprijs' },
  { value: '3d', label: '3D-taart', hint: 'meerprijs' },
];

/** Old values still found in stored orders, so they keep a readable label. */
const LEGACY_TOPPERS: Option[] = [{ value: 'print', label: 'Opdruk op taart' }, { value: 'kunststof', label: 'Kunststof figuurtje' }];

export function cakeSize(item: Pick<AanvraagItem, 'persons'>): CakeSize | undefined {
  return CAKE_SIZES.find(s => s.value === item.persons);
}

export function cakeFlavor(value: string | undefined): CakeFlavor | undefined {
  return CAKE_FLAVORS.find(f => f.value === value);
}

/** Per-layer cake flavours (bottom → top), or null when the value isn't a list of cake flavours
 *  (e.g. free text typed by the admin, like "Aardbei, Choco"). */
export function layerFlavors(value: string | undefined): string[] | null {
  if (!value || !value.includes(',')) return null;
  const parts = value.split(',').map(p => p.trim());
  return parts.every(p => p === '' || cakeFlavor(p)) ? parts : null;
}

/** The most expensive flavour category in a cake flavour value (single or per layer). */
export function flavorCategory(value: string | undefined): FlavorCategory {
  const values = layerFlavors(value) ?? [value ?? ''];
  const id = Math.max(0, ...values.map(v => cakeFlavor(v)?.category ?? 0));
  return FLAVOR_CATEGORIES[id];
}

const LAYER_NAMES: Record<number, string[]> = { 2: ['Onder', 'Boven'], 3: ['Onder', 'Midden', 'Boven'] };

/** Label of any flavour value: per-layer cake flavours, cake list, koekjes/mini list, or the raw value. */
export function flavorLabel(value: string | undefined): string {
  if (!value) return '';
  const layers = layerFlavors(value);
  if (layers) {
    const names = LAYER_NAMES[layers.length] ?? layers.map((_, i) => `Laag ${i + 1}`);
    return layers.map((v, i) => `${names[i]}: ${cakeFlavor(v)?.label ?? 'geen voorkeur'}`).join(' · ');
  }
  const mini = miniFlavorParts(value);
  if (mini) return mini.map((v, i) => `${MINI_FLAVOR_PARTS[i].label}: ${optionLabel(MINI_FLAVOR_PARTS[i].options, v)}`).join(' · ');
  return cakeFlavor(value)?.label ?? KOEKJE_FLAVORS.find(o => o.value === value)?.label ?? optionLabel(FLAVORS, value);
}

export function topperLabel(value: string | undefined): string {
  if (!value) return '';
  return TOPPERS.find(o => o.value === value)?.label ?? optionLabel(LEGACY_TOPPERS, value);
}

/** Deposit for one item: only feesttaarten have one. */
export function itemDeposit(item: AanvraagItem): number {
  return item.product === 'feesttaart' ? (cakeSize(item)?.deposit ?? 0) : 0;
}

export const MINI_TYPES: Array<Option & { min: number; step: number }> = [
  { value: 'cupcakes', label: 'Cupcakes', min: 12, step: 6 },
  { value: 'mini-cupcakes', label: 'Mini cupcakes', min: 24, step: 12 },
];

export const KOEKJES_QTY = { min: 24, step: 12, max: 480 };
export const MINI_MAX = 480;
export const MAX_ITEMS = 6;

export const PICKUP_TIMES = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00'];

export function productName(id: string): string {
  return PRODUCTS.find(p => p.id === id)?.name ?? kerstProduct(id)?.name ?? id;
}

export function optionLabel(options: Option[], value: string | undefined): string {
  if (!value) return '';
  return options.find(o => o.value === value)?.label ?? value;
}


/** Indicative price in euro. Mirrors the tariffs communicated on the collection pages. */
export function itemPrice(item: AanvraagItem): number {
  if (item.product === 'feesttaart') {
    const size = cakeSize(item) ?? CAKE_SIZES[0];
    const surcharge = flavorCategory(item.flavor).surcharge;
    return Math.round((size.base + surcharge * size.persons) * 100) / 100;
  }
  if (item.product === 'koekjes') return Math.round((item.quantity || KOEKJES_QTY.min) * PRICES.koekje * 100) / 100;
  if (item.product === 'mini-gebak') {
    const type = MINI_TYPES.find(t => t.value === item.miniType) ?? MINI_TYPES[0];
    return Math.round((item.quantity || type.min) * miniUnitPrice(type.value) * 100) / 100;
  }
  const kerst = kerstProduct(item.product);
  if (kerst) return Math.round((item.quantity || kerst.qty.min) * kerst.price * 100) / 100;
  return 0;
}

export function itemSummary(item: AanvraagItem): string {
  const parts: string[] = [];
  if (item.event) parts.push(optionLabel(EVENTS, item.event));
  if (item.persons) {
    const size = cakeSize(item);
    parts.push(size ? `${size.label} (${size.hint})` : `${item.persons} personen`);
  }
  if (item.miniType) parts.push(optionLabel(MINI_TYPES, item.miniType));
  const kerst = kerstProduct(item.product);
  if (kerst) return `${item.quantity ?? kerst.qty.min} × ${kerst.portions}`;
  if (item.quantity) parts.push(`${item.quantity} stuks`);
  if (item.flavor) parts.push(flavorLabel(item.flavor));
  if (item.topper) parts.push(topperLabel(item.topper));
  return parts.join(' · ');
}

/** Returns a list of problems (empty = valid). Used client- and server-side. */
export function validateItem(item: AanvraagItem): string[] {
  const errors: string[] = [];
  const kerst = kerstProduct(item.product);
  if (!PRODUCTS.some(p => p.id === item.product) && !kerst) {
    errors.push('Onbekend product');
    return errors;
  }
  if (kerst) {
    const q = Number(item.quantity);
    if (!Number.isInteger(q) || q < kerst.qty.min || q > kerst.qty.max) errors.push(`Kies tussen ${kerst.qty.min} en ${kerst.qty.max} ${kerst.unit}`);
    if ((item.allergies?.length ?? 0) > 500) errors.push('Allergieën: maximaal 500 tekens');
    if ((item.message?.length ?? 0) > 1000) errors.push('Opmerkingen: maximaal 1000 tekens');
    return errors;
  }
  if (item.product === 'feesttaart') {
    if (!item.event || !EVENTS.some(o => o.value === item.event)) errors.push('Kies een gelegenheid');
    if (!cakeSize(item)) errors.push('Kies het aantal personen');
    if (item.topper && !TOPPERS.some(o => o.value === item.topper)) errors.push('Onbekende taarttopper');
    if (item.flavor) {
      const layers = layerFlavors(item.flavor);
      if (layers) {
        if (layers.length > (cakeSize(item)?.layers ?? 1)) errors.push('Meer smaken dan lagen');
      } else if (!cakeFlavor(item.flavor)) errors.push('Onbekende smaak');
    }
  } else if (item.flavor && !isValidOtherFlavor(item.product, item.flavor)) errors.push('Onbekende smaak');
  if (item.product === 'koekjes') {
    const q = Number(item.quantity);
    if (!Number.isInteger(q) || q < KOEKJES_QTY.min || q > KOEKJES_QTY.max) errors.push(`Minstens ${KOEKJES_QTY.min} koekjes`);
  }
  if (item.product === 'mini-gebak') {
    const type = MINI_TYPES.find(t => t.value === item.miniType);
    const q = Number(item.quantity);
    if (!type) errors.push('Kies een type mini-gebak');
    else if (!Number.isInteger(q) || q < type.min || q > MINI_MAX) errors.push(`Minstens ${type.min} stuks`);
  }
  if (item.image && !isUploadKey(item.image)) errors.push('Ongeldige voorbeeldfoto');
  if ((item.allergies?.length ?? 0) > 500) errors.push('Allergieën: maximaal 500 tekens');
  if ((item.message?.length ?? 0) > 1000) errors.push('Opmerkingen: maximaal 1000 tekens');
  return errors;
}

export function isUploadKey(key: string): boolean {
  return /^aanvragen\/\d{4}-\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(key);
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}

export function formatEuro(n: number): string {
  return '€' + n.toFixed(2);
}

/** Dutch notation for price lists: € 92,80 */
export function formatEuroNl(n: number): string {
  return '€ ' + n.toFixed(2).replace('.', ',');
}

/** Totals may be stored as numbers (45) or legacy strings ("€45.00"). */
export function parseEuro(raw: unknown): number {
  if (typeof raw === 'number') return isFinite(raw) ? raw : 0;
  if (typeof raw !== 'string') return 0;
  const n = parseFloat(raw.replace(',', '.').replace(/[^0-9.]/g, ''));
  return isNaN(n) ? 0 : n;
}

// Fill the derived prices and labels from the defaults (the stored prices are applied later).
applyPrices(DEFAULT_PRICES);
