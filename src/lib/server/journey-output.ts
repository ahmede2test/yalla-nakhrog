import 'server-only';
import {z} from 'zod';
// Validate provider results before returning them to a browser. These types
// describe the preview RPC contract, not the separate production app schema.
const id=z.string().uuid();
const category=z.enum(['restaurant','cafe','entertainment']);
const draft=z.object({id,name:z.string(),category,description:z.string(),address:z.string(),hours:z.string(),latitude:z.number().finite().nullable(),longitude:z.number().finite().nullable()});
const submission=draft.extend({draft_id:id,status:z.enum(['pending','approved','rejected']),decision_note:z.string().nullable(),submitted_at:z.string(),reviewed_at:z.string().nullable()});
const publication=z.object({id,draft_id:id,name:z.string(),visible:z.boolean(),published_at:z.string().nullable()});
export function journeyRows(kind:'draft'|'submission'|'publication',value:unknown){
 const schema=kind==='draft'?draft:kind==='submission'?submission:publication;
 // z.object strips additional keys, including any accidental owner or token.
 return z.array(schema).max(100).parse(value);
}
