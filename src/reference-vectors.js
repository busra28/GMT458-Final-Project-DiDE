'use strict';
const LAYERS = Object.freeze({
  roads: { table: 'dide_reference.roads', minZoom: 15 },
  buildings: { table: 'dide_reference.buildings', minZoom: 16 }
});
const LIMIT = 1500;
const MAX_SPAN = 0.12;
function validBounds(body) {
  const {west,south,east,north,zoom} = body || {};
  return [west,south,east,north,zoom].every(Number.isFinite) &&
    west >= -180 && east <= 180 && south >= -90 && north <= 90 &&
    west < east && south < north && east-west <= MAX_SPAN &&
    north-south <= MAX_SPAN && Number.isInteger(zoom) && zoom <= 22;
}
function createReferenceVectorsHandler({pool,caseStudyName}) {
  return async (req,res) => {
    const key = req.params?.layer;
    if (caseStudyName !== 'Milano' || !Object.hasOwn(LAYERS,key)) {
      return res.status(404).json({ok:false,error:'reference_layer_unavailable'});
    }
    const {table,minZoom} = LAYERS[key];
    if (!validBounds(req.body) || req.body.zoom < minZoom) {
      return res.status(400).json({ok:false,error:'zoom_in'});
    }
    const {west,south,east,north} = req.body;
    // Only the two tables above can be interpolated. All bounds are parameters.
    const sql = `
      SELECT jsonb_build_object('type','Feature',
        'geometry',ST_AsGeoJSON(geom,6)::jsonb,
        'properties',jsonb_build_object('id',id)) AS feature
      FROM ${table}
      WHERE geom && ST_MakeEnvelope($1,$2,$3,$4,4326)
        AND ST_Intersects(geom,ST_MakeEnvelope($1,$2,$3,$4,4326))
      ORDER BY id LIMIT ${LIMIT+1}
    `;
    try {
      const {rows} = await pool.query(sql,[west,south,east,north]);
      const features = rows.slice(0,LIMIT).map(r=>r.feature);
      return res.json({ok:true,type:'FeatureCollection',features,count:features.length,truncated:rows.length>LIMIT,limit:LIMIT});
    } catch(e) {
      if(e.code==='42P01'||e.code==='3F000') return res.status(503).json({ok:false,error:'reference_data_not_imported'});
      console.error('[reference-vectors]',e.code||'query failed');
      return res.status(500).json({ok:false,error:'reference_query_failed'});
    }
  };
}
module.exports={createReferenceVectorsHandler,validBounds};
