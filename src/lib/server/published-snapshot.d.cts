export type PublishedPlace = {id:string;name:string;category:'restaurant'|'cafe'|'entertainment';address:string;description:string};
export function projectPublishedPlace(row:unknown):PublishedPlace|null;
