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
