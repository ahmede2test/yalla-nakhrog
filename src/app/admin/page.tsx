import SiteHeader from '@/components/SiteHeader';
import DemoDashboard from '@/components/DemoDashboard';
import ReviewTest from '@/components/ReviewTest';
import {journeyPreviewEnabled} from '@/lib/server/journey';
export const dynamic='force-dynamic';
export default function Page(){return <><SiteHeader/>{journeyPreviewEnabled()?<ReviewTest/>:<DemoDashboard admin/>}</>}
