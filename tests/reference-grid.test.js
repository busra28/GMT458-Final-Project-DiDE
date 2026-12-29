'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createReferenceGrid } = require('../src/reference-grid');

function fixture(t) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dide-grid-'));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  const file = path.join(rootDir, 'case_study', 'Milano', 'aggregation_layer', 'h3_milan.geojson');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{"type":"FeatureCollection","features":[]}');
  return {rootDir,file};
}
test('available only for the configured Milano case study with the fixed file', t => {
  const {rootDir,file} = fixture(t);
  assert.equal(createReferenceGrid({rootDir,caseStudyName:'Milano'}).available(),true);
  assert.equal(createReferenceGrid({rootDir,caseStudyName:'Hacettepe'}).available(),false);
  fs.unlinkSync(file);
  assert.equal(createReferenceGrid({rootDir,caseStudyName:'Milano'}).available(),false);
});
test('serves the fixed file and ignores arbitrary request filenames', t => {
  const {rootDir,file} = fixture(t);
  const grid = createReferenceGrid({rootDir,caseStudyName:'Milano'});
  let actual;
  const res = {type(m){assert.equal(m,'application/geo+json');return this;},
    sendFile(p,opts,done){actual=p;assert.equal(opts.maxAge,3600000);done();}};
  grid.serve({query:{path:'../../.env'}},res,()=>assert.fail('unexpected error'));
  assert.equal(actual,file);
});
test('missing or unrelated case study returns 404', t => {
  const {rootDir} = fixture(t);
  const grid = createReferenceGrid({rootDir,caseStudyName:'Hacettepe'});
  const res = {status(code){assert.equal(code,404);return this;},
    json(body){assert.equal(body.error,'reference_grid_unavailable');}};
  grid.serve({},res,()=>assert.fail('unexpected error'));
});
