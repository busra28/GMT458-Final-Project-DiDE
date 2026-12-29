'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSpatialSearchHandler, RADII } = require('../src/spatial-search');

function setup({ rows = [], showGood = true, showBad = false, fail = false } = {}) {
  const calls = [];
  const handler = createSpatialSearchHandler({ showGood, showBad, pool: {
    async query(sql, params) {
      calls.push({ sql, params });
      if (fail) throw Object.assign(new Error('test failure'), { code: 'TEST' });
      return { rows };
    }
  }});
  async function request(body, user) {
    const result = { code: 200, headers: {} };
    const res = {
      set(k,v) { result.headers[k] = v; return this; },
      status(code) { result.code = code; return this; },
      json(data) { result.data = data; return this; }
    };
    await handler({ body, user }, res);
    return result;
  }
  return { calls, request };
}
const body = { lat: 45.4642, lng: 9.19, radius: 500 };
test('validates coordinates and allowed numeric radii before touching DB', async () => {
  const h = setup();
  for (const input of [null, {}, {...body, radius:400}, {...body,radius:'500'}, {...body,lat:91}, {...body,lng:-181}, {...body,lat:null}, {...body,lng:'9.19'}, {...body,lat:Infinity}]) {
    assert.equal((await h.request(input)).code, 400);
  }
  assert.equal(h.calls.length, 0);
  for (const radius of RADII) assert.equal((await h.request({...body,radius})).code, 200);
});
test('anonymous search follows public-map flags; exact distance and indexable filter', async () => {
  const h = setup();
  const r = await h.request(body);
  assert.deepEqual(h.calls[0].params, [9.19,45.4642,500,true,false]);
  const sql = h.calls[0].sql;
  assert.match(sql, /ST_DWithin\(o\.geom::geography/);
  assert.match(sql, /ORDER BY distance_m ASC, o.event_id ASC/);
  assert.match(sql, /COALESCE\(o.active, true\) = true/);
  assert.match(sql, /last_agreed_date/);
  assert.match(sql, /LIMIT 200/);
  assert.deepEqual(r.data, {ok:true,radius:500,count:0,total:0,limit:200,records:[]});
  assert.equal(r.headers['Cache-Control'], 'no-store');
});
test('denies guests when map visibility is off; signed-in users retain existing map access', async () => {
  const h = setup({showGood:false,showBad:false});
  assert.equal((await h.request(body)).code, 401);
  assert.equal(h.calls.length, 0);
  assert.equal((await h.request(body,{id:1})).code,200);
  assert.deepEqual(h.calls[0].params,[9.19,45.4642,500,true,true]);
});
test('bad-only guest visibility uses its configured flag', async () => {
  const h = setup({showGood:false,showBad:true});
  await h.request(body);
  assert.deepEqual(h.calls[0].params,[9.19,45.4642,500,false,true]);
});
test('returns safe fields, numeric distances, and total before limiting', async () => {
  const h = setup({rows:[{event_id:7,event_type_id:2,event_type_name:'Test',event_type_name_translations:'Test EN',latitude:'45.46',longitude:'9.19',distance_m:'123.456',total:'245',created_by_name:'secret',description:'private'}]});
  const r = await h.request(body);
  assert.equal(r.data.total,245);
  assert.equal(r.data.count,1);
  assert.equal(r.data.records[0].distance_m,123.5);
  assert.equal(r.data.records[0].latitude,45.46);
  assert.equal(r.data.records[0].created_by_name,undefined);
  assert.equal(r.data.records[0].description,undefined);
});
test('DB errors return generic response', async () => {
  const h = setup({fail:true});
  const r = await h.request(body);
  assert.equal(r.code,500);
  assert.deepEqual(r.data,{ok:false,error:'spatial_search_failed'});
});
