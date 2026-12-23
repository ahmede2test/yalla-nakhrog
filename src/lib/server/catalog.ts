import 'server-only';
import {withPublicCatalog} from './drafts';
import {publicPlace} from './catalog-adapter';
import {productionRuntime} from './environment-gate';
// Never expose the real catalog without an explicit, separately reviewed opt-in.
export function catalogEnabled(){return !productionRuntime() && process.env.CATALOG_API_ENABLED==='true' && !!process.env.DATABASE_URL}
export async function publicCatalog(){return withPublicCatalog(async db=>(await db.query('SELECT id,name,category,address,description,published_at FROM app_catalog.visible_places()')).rows.map(publicPlace))}

export async function searchCatalog(query:string,category:string,offset:number){return withPublicCatalog(async db=>(await db.query('SELECT id,name,category,address,description,published_at FROM app_catalog.search_places($1,$2,$3)',[query,category,offset])).rows.map(publicPlace))}

export async function catalogDetail(id:string){return withPublicCatalog(async db=>((rows)=>rows[0]?publicPlace(rows[0]):null)((await db.query('SELECT id,name,category,address,description,published_at FROM app_catalog.place_detail($1)',[id])).rows))}
