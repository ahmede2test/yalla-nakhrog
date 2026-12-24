'use strict';
// Projection for the production app.places publication shape. The caller must
// select only non-deleted, approved publications; this function cannot verify
// approval or authorization. No database access and no demo-data fallback.
const {z}=require('zod');
const snapshot=z.object({
 name:z.string().trim().min(1).max(80),
 category:z.enum(['restaurant','cafe','entertainment']),
 address:z.string().max(500),
 description:z.string().max(1000),
});
const id=z.string().uuid();
function projectPublishedPlace(row){
 if(!row || typeof row!=='object' || row.deleted_at !== null || row.published==null)return null;
 const placeId=id.safeParse(row.id), data=snapshot.safeParse(row.published);
 if(!placeId.success || !data.success)return null;
 // Never spread database JSON or the row: it can contain private or draft data.
 return {id:placeId.data,name:data.data.name,category:data.data.category,address:data.data.address,description:data.data.description};
}
module.exports={projectPublishedPlace};
