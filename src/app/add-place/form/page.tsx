import SiteHeader from '@/components/SiteHeader';
import OwnerWorkspace from '@/components/OwnerWorkspace';
import {stageAuthEnabled} from '@/lib/server/drafts';
import {placeImagesEnabled} from '@/lib/server/place-images';
import {reviewEnabled} from '@/lib/server/reviews';
export const dynamic='force-dynamic';
export default function Page(){return <><SiteHeader/><OwnerWorkspace enabled={stageAuthEnabled()&&reviewEnabled()} imagesEnabled={placeImagesEnabled()}/></>}
