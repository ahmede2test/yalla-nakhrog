'use strict';
const assert=require('node:assert/strict');
const {projectPublishedPlace}=require('../src/lib/server/published-snapshot.cjs');
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const row={id,deleted_at:null,name:'unreviewed draft',owner_id:'private owner',published:{name:'Reviewed',category:'cafe',address:'Address',description:'Description',phone:'private',review_note:'private',hours:'private'}};
assert.deepEqual(projectPublishedPlace(row),{id,name:'Reviewed',category:'cafe',address:'Address',description:'Description'});
for(const bad of [null,{}, {...row,deleted_at:'2026-01-01'}, {...row,published:null}, {...row,id:'bad'}, {...row,published:{...row.published,category:'other'}}, {...row,published:{...row.published,name:'  '}}, {...row,published:{...row.published,description:'x'.repeat(1001)}}, {...row,published:'invalid'}])assert.equal(projectPublishedPlace(bad),null);
console.log('Published snapshot projection passed (local only; approval and database access not tested).');
