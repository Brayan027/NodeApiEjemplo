/**
 * =============================================================================
 * RESPUESTAS HTTP ESTANDARIZADAS (src/shared/utils/response.js)
 * =============================================================================
 *
 * ¿POR QUÉ ESTANDARIZAR LAS RESPUESTAS?
 * Un frontend (React, Angular, móvil) odia que un endpoint devuelva un array,
 * otro devuelva `{ msg: "..." }` y otro `{ error: "..." }`.
 *
 * Con un sobre (envelope) consistente, el consumidor de tu API siempre sabe
 * exactamente qué estructura esperar:
 *
 * Éxito:
 * {
 *   "ok": true,
 *   "status": 200,
 *   "message": "Clientes obtenidos con éxito",
 *   "data": [...],
 *   "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 },
 *   "requestId": "c1f3..."
 * }
 *
 * Error:
 * {
 *   "ok": false,
 *   "status": 400,
 *   "code": "VALIDATION_ERROR",
 *   "message": "Los datos enviados no son válidos",
 *   "details": [{ "field": "nombre", "message": "..." }],
 *   "requestId": "c1f3..."
 * }
 * =============================================================================
 */

function sendSuccess(res, { status = 200, message = 'OK', data = null, meta = undefined } = {}) {
  const payload = {
    ok: true,
    status,
    message,
    data,
    ...(meta !== undefined ? { meta } : {}),
    requestId: res.locals.requestId,
  };

  return res.status(status).json(payload);
}

function sendError(
  res,
  {
    status = 500,
    code = 'INTERNAL_ERROR',
    message = 'Error interno del servidor',
    details = undefined,
  } = {}
) {
  const payload = {
    ok: false,
    status,
    code,
    message,
    ...(details !== undefined && details !== null ? { details } : {}),
    requestId: res.locals.requestId,
  };

  return res.status(status).json(payload);
}

module.exports = {
  sendSuccess,
  sendError,
};
