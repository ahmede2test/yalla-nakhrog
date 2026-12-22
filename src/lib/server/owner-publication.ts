import 'server-only';
import {enabled,withUser,readVisibleOwnerPublications,searchVisibleOwnerPublications} from './drafts';
import {reviewEnabled} from './reviews';
import {journeyPreviewEnabled} from './journey';
import {publicPlace} from './catalog-adapter';
// This experimental feature must never run against a production database.
// The SQL prototype is not yet a migration and must not be enabled remotely.
export function ownerPublicationEnabled(){return journeyPreviewEnabled() && enabled() && reviewEnabled() && process.env.OWNER_PUBLICATION_PROTOTYPE_ENABLED==='true'}
// The real-only catalog remains restricted to the protected preview.
export function reviewedCatalogPreviewEnabled(){return ownerPublicationEnabled() && process.env.REVIEWED_CATALOG_ONLY==='true'}
export async function ownPublications(user:string){return withUser(user,async db=>(await db.query('select * from app_private.prototype_own_publications()')).rows)}
export async function unpublishOwn(user:string,id:string){return withUser(user,async db=>(await db.query('select app_private.prototype_owner_unpublish($1) as changed',[id])).rows[0]?.changed===true)}
export async function ownerPublicPlaces(){return (await readVisibleOwnerPublications()).map(publicPlace)}
export async function ownerPublicDetail(id:string){const rows=await readVisibleOwnerPublications(id);return rows[0]?publicPlace(rows[0]):null}

export async function searchOwnerPublicPlaces(query:string,category:string,offset:number){return (await searchVisibleOwnerPublications(query,category,offset)).map(publicPlace)}
