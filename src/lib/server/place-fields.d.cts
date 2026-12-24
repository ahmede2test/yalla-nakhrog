export type PlaceFields={name:string;category:'restaurant'|'cafe'|'entertainment';address:string;phone:string;hours:string;description:string};
export function cleanPlaceFields(value:unknown):PlaceFields|null;
