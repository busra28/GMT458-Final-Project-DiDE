'use strict';
const fs = require('node:fs');
const path = require('node:path');

// The Milano grid is an existing case-study asset. Expose only this fixed file;
// no client-supplied filename and no change to aggregation configuration.
function createReferenceGrid({ rootDir, caseStudyName }) {
  const file = path.resolve(rootDir, 'case_study', 'Milano', 'aggregation_layer', 'h3_milan.geojson');
  function available() {
    if (caseStudyName !== 'Milano') return false;
    try { return fs.statSync(file).isFile(); } catch { return false; }
  }
  function serve(_req, res, next) {
    if (!available()) return res.status(404).json({ error: 'reference_grid_unavailable' });
    res.type('application/geo+json');
    return res.sendFile(file, { maxAge: 3600000 }, err => {
      if (!err) return;
      if (res.headersSent) return next(err);
      return res.status(err.statusCode === 404 ? 404 : 500).json({ error: 'reference_grid_unavailable' });
    });
  }
  return { available, serve };
}
module.exports = { createReferenceGrid };
