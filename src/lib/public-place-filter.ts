import type {PublicPlace} from './server/catalog-adapter';

const labels:Record<PublicPlace['category'],string>={restaurant:'مطاعم',cafe:'كافيهات',entertainment:'ترفيه'};
const normalize=(value:string)=>value.toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').trim();

// A public snapshot deliberately has no rating, offer, map position or subtype.
// Never fill those fields from the illustrative sample catalog.
export function filterPublicPlaces<T extends Pick<PublicPlace,'id'|'name'|'category'|'address'|'description'>>(places:T[],query:string,category:string,address=''){
 return places.filter(place=>{
  const label=labels[place.category];
  const categoryMatch=category==='الكل'||category===label||(category==='مطاعم وكافيهات'&&(place.category==='restaurant'||place.category==='cafe'));
  return categoryMatch&&normalize(`${place.name} ${place.address} ${place.description} ${label}`).includes(normalize(query))&&normalize(place.address).includes(normalize(address));
 });
}
