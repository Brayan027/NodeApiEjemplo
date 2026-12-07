/**
 * =============================================================================
 * ENDPOINT DE SALUD / HEALTHCHECK (src/modules/health/health.routes.js)
 * =============================================================================
 *
 * ¿PARA QUÉ SIRVE `GET /api/health` EN LA VIDA REAL?
 * En producción (Docker, Kubernetes, AWS, Railway, Render, Nginx), los sistemas
 * hacen ping cada pocos segundos a `/api/health` para saber si tu API está viva
 * y conectada a su base de datos.
 *
 * - Si devuelve 200 -> Todo sano, recibe tráfico normal.
 * - Si devuelve 503 -> La DB cayó o el servidor está mal -> el balanceador deja
 *   de mandarle usuarios o reinicia el contenedor automáticamente.
 * =============================================================================
 */

const express = require('express');
const { checkConnection } = require('../../db/pool');
const asyncHandler = require('../../shared/utils/asyncHandler');
const { sendSuccess, sendError } = require('../../shared/utils/response');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const start = Date.now();
    let dbOk = false;

    try {
      dbOk = await checkConnection();
    } catch {
      dbOk = false;
    }

    const dbLatencyMs = Date.now() - start;

    if (!dbOk) {
      return sendError(res, {
        status: 503,
        code: 'SERVICE_UNAVAILABLE',
        message: 'La API está arriba pero no logra conectarse a MySQL.',
        details: {
          database: 'down',
          uptimeSeconds: Math.round(process.uptime()),
        },
      });
    }

    return sendSuccess(res, {
      status: 200,
      message: 'Servicio operativo',
      data: {
        status: 'ok',
        database: 'up',
        dbLatencyMs,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  })
);

module.exports = router;
