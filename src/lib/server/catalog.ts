import 'server-only';
import {withPublicCatalog} from './drafts';
import {publicPlace} from './catalog-adapter';
import {productionRuntime} from './environment-gate';
import {productionCatalogEnabled,readProductionCatalog} from './production-catalog';
// Production uses a separate, explicitly enabled provider contract; it never
// falls through to staging credentials or illustrative data.
export function catalogEnabled(){return productionRuntime()?productionCatalogEnabled():process.env.CATALOG_API_ENABLED==='true' && !!process.env.DATABASE_URL}
export async function publicCatalog(){if(productionRuntime())return readProductionCatalog('','',0,null);return withPublicCatalog(async db=>(await db.query('SELECT id,name,category,address,description,published_at FROM app_catalog.visible_places()')).rows.map(publicPlace))}
export async function searchCatalog(query:string,category:string,offset:number){if(productionRuntime())return readProductionCatalog(query,category,offset,null);return withPublicCatalog(async db=>(await db.query('SELECT id,name,category,address,description,published_at FROM app_catalog.search_places($1,$2,$3)',[query,category,offset])).rows.map(publicPlace))}
export async function catalogDetail(id:string){if(productionRuntime())return (await readProductionCatalog('','',0,id))[0]??null;return withPublicCatalog(async db=>((rows)=>rows[0]?publicPlace(rows[0]):null)((await db.query('SELECT id,name,category,address,description,published_at FROM app_catalog.place_detail($1)',[id])).rows))}
