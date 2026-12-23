export type CsvValue = {name:string;category:string;address:string;phone:string;hours:string;description:string};
export type CsvPreviewRow = {line:number;errors:string[];value?:CsvValue};
export const MAX_BYTES:number;
export const MAX_ROWS:number;
export const HEADERS:readonly string[];
export function previewCsv(bytes:Uint8Array):CsvPreviewRow[];
