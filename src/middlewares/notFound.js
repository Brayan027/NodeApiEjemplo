/**
 * =============================================================================
 * MANEJADOR DE RUTAS NO ENCONTRADAS - 404 (src/middlewares/notFound.js)
 * =============================================================================
 *
 * Si una petición llega hasta este middleware significa que NINGUNA ruta
 * definida en `app.js` coincidió con el método + URL solicitados.
 *
 * En lugar de dejar que Express devuelva HTML (`Cannot GET /api/loquesea`),
 * lanzamos un `NotFoundError` para que nuestra API SIEMPRE responda JSON limpio.
 * =============================================================================
 */

const { NotFoundError } = require('../shared/errors/AppError');

function notFound(req, _res, next) {
  next(new NotFoundError(`La ruta ${req.method} ${req.originalUrl} no existe.`));
}

module.exports = notFound;
