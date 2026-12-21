// Fictional examples: coordinates and names are not real listings.
export type DemoPlace = { id:number; name:string; english:string; category:'مطاعم'|'كافيهات'|'ترفيه'; subtype:string; address:string; area:string; image:string; gallery:string[]; description:string; lat:number; lng:number };
export const places: DemoPlace[] = [
 {id:1,name:'مطعم تجريبي',english:'Sample Restaurant',category:'مطاعم',subtype:'مشويات',address:'عنوان تجريبي',area:'منطقة تجريبية',image:'/images/restaurant.webp',gallery:['/images/restaurant.webp','/images/restaurant-2.webp','/images/restaurant-3.webp'],description:'أكلة حلوة ولمّة أحلى.',lat:30.5574,lng:31.0101},
 {id:2,name:'كافيه تجريبي',english:'Sample Café',category:'كافيهات',subtype:'كوفي شوب',address:'عنوان تجريبي',area:'منطقة تجريبية',image:'/images/cafe.webp',gallery:['/images/cafe.webp','/images/cafe-2.webp','/images/cafe-3.webp'],description:'قهوة مظبوطة ووقت على رواقة.',lat:30.5580,lng:31.0108},
 {id:3,name:'مكان ترفيهي تجريبي',english:'Sample Entertainment',category:'ترفيه',subtype:'ألعاب',address:'عنوان تجريبي',area:'منطقة تجريبية',image:'/images/fun.webp',gallery:['/images/fun.webp','/images/fun-2.webp','/images/fun-3.webp'],description:'خروجة مختلفة مع أصحابك.',lat:30.5620,lng:31.0040},
];
