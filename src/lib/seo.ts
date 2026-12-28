// Shared SEO helpers: one production origin, one JSON-LD serialiser, and the
// structured-data shapes that appear on more than one page. Keeping them here
// means a place page, the directory list and the guide can never drift apart.
export const SITE_URL = 'https://yalla-nakhrog.vercel.app';
export const CITY = 'شبين الكوم';
export const REGION = 'المنوفية';

export function absoluteUrl(path: string) {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

// JSON-LD is injected with dangerouslySetInnerHTML, so `<` must be escaped to
// stop a place name containing markup from closing the script tag early.
export function ldJson(data: unknown) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function categoryAr(category: string) {
  return category === 'cafe' ? 'كافيه' : category === 'entertainment' ? 'ترفيه' : 'مطعم';
}

const TYPE_LABELS: Record<string, string> = {restaurant: 'مطعم', cafe: 'كافيه', entertainment: 'ترفيه'};

// A place can be a café and a restaurant at once; this renders the full set the
// owner ticked ("مطعم وكافيه") while the primary type stays first for sorting.
export function typeLabel(primary: string, categories?: string[] | null) {
  const picked = Array.isArray(categories) && categories.length ? categories.filter((c) => TYPE_LABELS[c]) : [];
  const ordered = ['restaurant', 'cafe', 'entertainment'].filter((c) => picked.includes(c));
  const list = ordered.length ? ordered : [primary];
  return list.map((c) => TYPE_LABELS[c] ?? TYPE_LABELS.restaurant).join(' و ');
}

export function businessType(category: string) {
  return category === 'restaurant' ? 'Restaurant' : category === 'cafe' ? 'CafeOrCoffeeShop' : 'EntertainmentBusiness';
}

export function breadcrumbLd(trail: {name: string; path: string}[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((step, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: step.name,
      item: absoluteUrl(step.path),
    })),
  };
}

// Ordered list of places, used on the directory and the explore page so Google
// understands the set of listings rather than a pile of unrelated links.
export function itemListLd(name: string, path: string, places: {name: string; path: string}[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    url: absoluteUrl(path),
    numberOfItems: places.length,
    itemListElement: places.map((place, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: place.name,
      url: absoluteUrl(place.path),
    })),
  };
}

export function faqLd(items: {question: string; answer: string}[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {'@type': 'Answer', text: item.answer},
    })),
  };
}
