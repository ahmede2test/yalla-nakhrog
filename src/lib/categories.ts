export function categoryIcon(category: string): string {
  if (category === 'مطاعم') return '/icons/restaurant.svg';
  if (category === 'كافيهات') return '/icons/cafe.svg';
  if (category === 'ترفيه') return '/icons/fun.svg';
  return '/brand/icon.svg';
}
