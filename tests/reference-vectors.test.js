'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createReferenceVectorsHandler}=require('../src/reference-vectors');
const {extractGeometries}=require('../scripts/build-reference-vectors-sql');
const body={west:9.18,south:45.45,east:9.20,north:45.47,zoom:16};
function setup({rows=[],error=null,caseStudyName='Milano'}={}) {
 const calls=[];
 const handler=createReferenceVectorsHandler({caseStudyName,pool:{async query(sql,args){calls.push({sql,args});if(error)throw error;return {rows};}}});
 async function req(layer='roads',input=body) {
  const result={status:200};
  await handler({params:{layer},body:input},{status(s){result.status=s;return this;},json(d){result.data=d;return this;}});
  return result;
 }
 return{calls,req};
}
test('rejects unknown layers and non-Milano configurations',async()=>{
 const h=setup();assert.equal((await h.req('roads; DROP TABLE event')).status,404);assert.equal(h.calls.length,0);
 assert.equal((await setup({caseStudyName:'Hacettepe'}).req()).status,404);
});
test('validates bounds and minimum zoom before database calls',async()=>{
 const h=setup();
 for(const b of [{...body,east:99},{...body,west:'9.18'},{...body,north:45.4},{...body,zoom:14},{...body,zoom:NaN}]){
  assert.equal((await h.req('roads',b)).status,400);
 }
 assert.equal((await h.req('buildings',{...body,zoom:15})).status,400);assert.equal(h.calls.length,0);
});
test('parameterized spatial envelope and separate reference tables',async()=>{
 const h=setup({rows:[{feature:{type:'Feature',geometry:{},properties:{id:1}}}]});
 assert.equal((await h.req('buildings')).data.count,1);
 assert.match(h.calls[0].sql,/FROM dide_reference.buildings/);
 assert.match(h.calls[0].sql,/geom && ST_MakeEnvelope\(\$1,\$2,\$3,\$4,4326\)/);
 assert.deepEqual(h.calls[0].args,[9.18,45.45,9.20,45.47]);
});
test('caps response and signals truncation',async()=>{
 const h=setup({rows:Array.from({length:1501},(_,id)=>({feature:{id}}))});
 const {data}=await h.req();
 assert.equal(data.features.length,1500);assert.equal(data.truncated,true);
});
test('missing import gives explicit 503',async()=>{
 const h=setup({error:{code:'42P01'}});assert.equal((await h.req()).status,503);
});
test('import parser rejects incomplete or invalid sources',()=>{
 assert.throws(()=>extractGeometries('DROP TABLE event;','roads'),/expected/);
 assert.throws(()=>extractGeometries('INSERT INTO "public"."roads" (geom) VALUES (\'abc\', 1);','roads'),/Invalid/);
});
