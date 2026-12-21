import CatalogPage from './catalog/page';
export const dynamic = 'force-dynamic';
export default function Page(){return <CatalogPage searchParams={Promise.resolve({})}/>;}
