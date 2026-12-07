/**
 * =============================================================================
 * TRAZABILIDAD POR PETICIÓN: REQUEST ID (src/middlewares/requestId.js)
 * =============================================================================
 *
 * ¿POR QUÉ ASIGNAR UN ID A CADA PETICIÓN?
 * Imagina que tienes 500 usuarios conectados y uno reporta un error 500 a las
 * 10:14 AM. Sin Request ID, buscar en los logs cuál de las 500 peticiones falló
 * es buscar una aguja en un pajar.
 *
 * Con Request ID:
 * - Cada petición recibe un UUID único (o respeta `X-Request-Id` si viene de un
 *   API Gateway / Nginx).
 * - Se devuelve en la cabecera `X-Request-Id` y en el JSON de respuesta.
 * - Se imprime en los logs de Morgan y en el errorHandler.
 * -> El usuario te manda su `requestId`, lo buscas en los logs y encuentras el
 *    error exacto en 2 segundos.
 * =============================================================================
 */

const crypto = require('crypto');

function requestId(req, res, next) {
  const incomingId = req.headers['x-request-id'];
  const id =
    typeof incomingId === 'string' && incomingId.trim().length > 0 && incomingId.length <= 64
      ? incomingId.trim()
      : crypto.randomUUID();

  req.requestId = id;
  res.locals.requestId = id;
  res.setHeader('X-Request-Id', id);

  next();
}

module.exports = requestId;
