// Amenity chips derived honestly from the owner's own description text.
// A chip only appears when the owner actually wrote about it — nothing is
// invented. WhatsApp links are built only from plausible Egyptian mobiles.
export type Amenity = { id: string; label: string };

const RULES: { id: string; label: string; pattern: RegExp }[] = [
  { id: 'wifi', label: 'واي فاي', pattern: /واي\s?فاي|wi-?fi|إنترنت مجاني|انترنت مجاني/i },
  { id: 'outdoor', label: 'قعدة خارجية', pattern: /قعدة خارجية|جلسة خارجية|قعدة[^،.]{0,30}خارجية|قعدة برا|outdoor/i },
  { id: 'indoor', label: 'قعدة داخلية', pattern: /قعدة داخلية|جلسة داخلية|قعدة جوه/i },
  { id: 'work', label: 'مناسب للشغل والمذاكرة', pattern: /شغل|مذاكرة|لابتوب|لاب توب|عمل عن بعد/i },
  { id: 'delivery', label: 'توصيل', pattern: /توصيل|ديليفري|طلب أونلاين|طلب اونلاين/i },
  { id: 'cards', label: 'دفع بالبطاقات', pattern: /بطاقات|فيزا|ماستر كارد|كروت بنكية/i },
  { id: 'open24', label: 'مفتوح على مدار الساعة', pattern: /على مدار الساعة|طوال اليوم|مفتوح ٢٤|مفتوح 24|٢٤ ساعة|24 ساعة/i },
  { id: 'family', label: 'مناسب للعائلات', pattern: /عائلات|أسر|أطفال|اطفال/i },
  { id: 'screens', label: 'شاشات رياضية', pattern: /شاشات|ماتشات|مباريات/i },
  { id: 'parking', label: 'باركينج', pattern: /باركينج|ركن سيارات|جراج|أماكن ركن/i },
  { id: 'specialty', label: 'قهوة مختصة', pattern: /قهوة مختصة|إسبريسو|اسبريسو|لاتيه|كابتشينو|قهوة تخصصية/i },
];

export function detectAmenities(text?: string | null): Amenity[] {
  if (!text) return [];
  return RULES.filter((r) => r.pattern.test(text)).map(({ id, label }) => ({ id, label }));
}

// Egyptian mobile → https://wa.me/20xxxxxxxxxx (010/011/012/015 only).
export function whatsappLink(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  let intl: string | null = null;
  if (/^20\d{10}$/.test(digits)) intl = digits;
  else if (/^0\d{10}$/.test(digits)) intl = `20${digits.slice(1)}`;
  if (!intl) return null;
  if (!/^1[0125]\d{8}$/.test(intl.slice(2))) return null;
  return `https://wa.me/${intl}`;
}

// Photo-less place covers: deterministic per-place gradient variants picked
// from the place id, so a row of fallbacks reads as designed covers rather
// than one repeated flat block. Shared by home, explore and detail cards.
export type CoverCategory = 'restaurant' | 'cafe' | 'entertainment';
const FALLBACK_VARIANTS: Record<CoverCategory, string[]> = {
 restaurant: ['linear-gradient(135deg,#8b3034 0%,#c25e3a 100%)','linear-gradient(135deg,#7a2e22 0%,#b3541e 100%)','linear-gradient(135deg,#93402a 0%,#cf7a3d 100%)'],
 cafe: ['linear-gradient(135deg,#8a5a33 0%,#c08a4e 100%)','linear-gradient(135deg,#6d4c2f 0%,#a87b4f 100%)','linear-gradient(135deg,#96684a 0%,#caa06a 100%)'],
 entertainment: ['linear-gradient(135deg,#385b4d 0%,#5d8a76 100%)','linear-gradient(135deg,#2e4a3f 0%,#4d7a68 100%)','linear-gradient(135deg,#41665a 0%,#6f9682 100%)'],
};
// Owner-approved temporary showcase place ids (seeded front-page content,
// deleted by the owner once real submissions arrive). Surfaced as having a
// photo so cards render the bundled display image via the image endpoint
// fallback in server/live-images. Real places are never listed here.
export const SHOWCASE_PLACE_IDS = new Set([
 '168d21c9-7050-482d-bb58-85b6ab1589b5',
 '8a0abd91-874e-4446-bd7b-2a908ab69ba9',
 '9631285e-196e-4a2d-a059-8ffe6aeb8de5',
 '23f8b07f-be6d-422c-8f00-2fc9ef0f63f5',
]);
export function isShowcasePlace(id: string): boolean { return SHOWCASE_PLACE_IDS.has(id); }
export function fallbackBackground(category: CoverCategory, id: string): string {
 let h = 0;
 for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
 const variants = FALLBACK_VARIANTS[category] ?? FALLBACK_VARIANTS.cafe;
 return variants[h % variants.length];
}
