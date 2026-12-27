'use strict';

/**
 * Health handlers for container orchestration and deployment platforms.
 * The liveness endpoint intentionally does not depend on PostgreSQL.
 * The readiness endpoint verifies both the database connection and PostGIS.
 */
function createHealthHandlers(pool) {
  async function live(_req, res) {
    return res.status(200).json({ status: 'alive', service: 'dide' });
  }

  async function ready(_req, res) {
    try {
      const result = await pool.query(
        'SELECT 1 AS database_ok, postgis_full_version() AS postgis_version'
      );
      if (!result.rowCount || !result.rows[0]?.postgis_version) {
        return res.status(503).json({
          status: 'not_ready',
          checks: { database: 'unknown', postgis: 'unknown' },
        });
      }

      return res.status(200).json({
        status: 'ready',
        checks: { database: 'ok', postgis: 'ok' },
      });
    } catch (_error) {
      // Do not disclose database hostnames, credentials, SQL, or stack traces.
      return res.status(503).json({
        status: 'not_ready',
        checks: { database: 'unavailable', postgis: 'unavailable' },
      });
    }
  }

  return { live, ready };
}

module.exports = { createHealthHandlers };
