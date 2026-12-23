import 'server-only';
import {productionRuntime} from './environment-gate';
// A production display must never fall back to illustrative places. This does
// not activate or approve a real catalog; its backend remains separately gated.
export function productionCatalogFallback(){return productionRuntime()}
