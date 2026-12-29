'use strict';
// Convert only the geometry literals from the supplied, fixed Milano exports.
// Do not execute their DROP TABLE / DDL statements. Output is an ASCII psql script.
const fs = require('node:fs');
const path = require('node:path');
const SOURCES = {
  roads: { count: 67262, type: 'LineString' },
  buildings: { count: 45947, type: 'MultiPolygon' }
};
function extractGeometries(text, name) {
  if (!Object.hasOwn(SOURCES,name)) throw new Error('Unknown layer');
  const prefix = new RegExp('^INSERT INTO "public"\\."' + name + '" ');
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!prefix.test(line)) continue;
    const m = line.match(/VALUES\s*\('([0-9A-Fa-f]+)'\s*,/);
    if (!m || m[1].length % 2 !== 0) throw new Error('Invalid geometry literal in ' + name);
    rows.push(m[1]);
  }
  if (rows.length !== SOURCES[name].count) throw new Error(name + ': expected ' + SOURCES[name].count + ', found ' + rows.length);
  return rows;
}
function build({root, output}) {
  // Validate both inputs in full before writing any SQL.
  const layers = Object.entries(SOURCES).map(([name, spec]) => ({
    name, spec, hex: extractGeometries(fs.readFileSync(path.join(root,'case_study','Milano','existing_data',name+'.sql'),'utf8'),name)
  }));
  let sql = 'BEGIN;\nCREATE SCHEMA IF NOT EXISTS dide_reference;\nCREATE TEMP TABLE dide_reference_import (wkb text NOT NULL) ON COMMIT DROP;\n';
  for (const {name,spec,hex} of layers) {
    sql += `CREATE TABLE IF NOT EXISTS dide_reference.${name} (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, geom geometry(${spec.type},4326) NOT NULL);
TRUNCATE dide_reference.${name} RESTART IDENTITY;
COPY dide_reference_import (wkb) FROM STDIN;
` + hex.join('\n') + '\n\\.\n' +
    `INSERT INTO dide_reference.${name}(geom) SELECT ST_GeomFromEWKB(decode(wkb,'hex')) FROM dide_reference_import;
TRUNCATE dide_reference_import;
CREATE INDEX IF NOT EXISTS ${name}_reference_geom_gix ON dide_reference.${name} USING GIST (geom);
ANALYZE dide_reference.${name};
`;
    // Fail the transaction if any source row was lost.
    sql += `DO $$ BEGIN IF (SELECT COUNT(*) FROM dide_reference.${name}) <> ${spec.count} THEN RAISE EXCEPTION 'Unexpected reference-layer row count'; END IF; END $$;\n`;
  }
  sql += "COMMIT;\nSELECT 'roads' AS layer, COUNT(*) AS features FROM dide_reference.roads UNION ALL SELECT 'buildings', COUNT(*) FROM dide_reference.buildings;\n";
  fs.writeFileSync(output, sql, {encoding:'ascii',flag:'wx'});
  return layers.map(({name,hex})=>({layer:name,features:hex.length}));
}
if (require.main === module) {
  try {
    const dest = process.argv[2];
    if (!dest) throw new Error('Provide a new output SQL path.');
    const rows = build({root:path.resolve(__dirname,'..'),output:path.resolve(dest)});
    console.table(rows);
    console.log('Reference import SQL generated.');
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports={extractGeometries,build,SOURCES};
