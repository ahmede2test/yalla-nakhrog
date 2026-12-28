'use client';
import {useEffect, useState} from 'react';
import {MapPin, Star} from 'lucide-react';
import {FavoriteButton} from './CatalogFavorites';
import ShareButton from './ShareButton';
import PlaceReportButton from './PlaceReportButton';
import PlaceReviews from './PlaceReviews';
import type {PlaceReviewsData} from '@/lib/server/place-reviews';

type Tab = 'profile' | 'menu' | 'reviews';

type Props = {
  placeId: string;
  placeName: string;
  hasCoords: boolean;
  reviewsCount: number;
  reviewsData: PlaceReviewsData;
  hasMenu: boolean;
  profileMain: React.ReactNode;
  profileSide: React.ReactNode;
  menu: React.ReactNode;
};

function tabFromHash(): Tab {
  if (typeof window === 'undefined') return 'profile';
  if (window.location.hash === '#pd-menu') return 'menu';
  if (window.location.hash === '#pd-reviews') return 'reviews';
  return 'profile';
}

// Real tab switching like the reference: البروفايل shows every info section
// (about, location, amenities, category + the status/gallery/socials
// sidebar), المنيو shows only the menu, التقييمات only the reviews. The
// action pills stay visible above the panels and jump to the right tab.
export default function PlaceDetailTabs({placeId, placeName, hasCoords, reviewsCount, reviewsData, hasMenu, profileMain, profileSide, menu}: Props) {
  const [tab, setTab] = useState<Tab>('profile');
  const [pendingScroll, setPendingScroll] = useState<string | null>(null);

  useEffect(() => { const t = tabFromHash(); setTab(t === 'menu' && !hasMenu ? 'profile' : t); }, [hasMenu]);
  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    if (!pendingScroll) return;
    const id = pendingScroll;
    setPendingScroll(null);
    const raf = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({behavior: 'smooth', block: 'start'});
    });
    return () => cancelAnimationFrame(raf);
  }, [pendingScroll, tab]);

  function go(next: Tab, scrollTo?: string) {
    setTab(next);
    setPendingScroll(scrollTo ?? null);
    const hash = next === 'profile' ? '#pd-profile' : next === 'menu' ? '#pd-menu' : '#pd-reviews';
    window.history.replaceState(null, '', scrollTo ? `#${scrollTo}` : hash);
  }

  const tabButton = (next: Tab, label: React.ReactNode) => (
    <button type="button" role="tab" aria-selected={tab === next} className={`pd-tab${tab === next ? ' is-active' : ''}`} onClick={() => go(next)}>{label}</button>
  );

  return <>
    <nav className="pd-tabs" aria-label="أقسام صفحة المكان" role="tablist">
      {tabButton('profile', 'البروفايل')}
      {hasMenu && tabButton('menu', 'المنيو')}
      {tabButton('reviews', <>التقييمات<span className="pd-tab-count">{reviewsCount}</span></>)}
    </nav>
    <div className="pd-actions">
      {hasCoords && <button type="button" className="pd-pill" onClick={() => go('profile', 'pd-location')}><MapPin size={17}/> اللوكيشن</button>}
      <FavoriteButton id={placeId}/>
      <ShareButton name={placeName}/>
      <button type="button" className="pd-pill" onClick={() => go('reviews', 'pd-reviews')}><Star size={17}/> اكتب تقييم</button>
      <PlaceReportButton placeId={placeId} placeName={placeName}/>
    </div>
    {tab === 'profile' && <div className="pd-layout" role="tabpanel">
      <div className="pd-main">{profileMain}</div>
      <aside className="pd-side">{profileSide}</aside>
    </div>}
    {tab === 'menu' && <div className="pd-panel-single" role="tabpanel">{menu}</div>}
    {tab === 'reviews' && <div className="pd-panel-single" role="tabpanel"><PlaceReviews placeId={placeId} data={reviewsData}/></div>}
  </>;
}
