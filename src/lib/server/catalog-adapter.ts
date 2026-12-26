import {z} from 'zod';
// Only the publicly reviewed snapshot is allowed through this boundary. Never
// backfill missing photos, ratings, hours or offers from the demo dataset.
const row=z.object({
 id:z.string().uuid(),name:z.string().min(1),category:z.enum(['restaurant','cafe','entertainment']),
 address:z.string(),description:z.string(),published_at:z.union([z.string(),z.date()]),
});
export type PublicPlace={id:string;name:string;category:'restaurant'|'cafe'|'entertainment';address:string;description:string;published_at:string};
export function publicPlace(value:unknown):PublicPlace{
 const item=row.parse(value),date=new Date(item.published_at);
 if(!Number.isFinite(date.getTime()))throw new Error('Invalid publication date');
 return {id:item.id,name:item.name,category:item.category,address:item.address,description:item.description,published_at:date.toISOString()};
}

// Detail-specific field comes exclusively from the approved publication snapshot.
export type PublicPlaceDetail=PublicPlace&{hours:string};
export function publicPlaceDetail(value:unknown):PublicPlaceDetail{
 const hours=z.object({hours:z.string()}).parse(value).hours;
 return {...publicPlace(value),hours};
}
