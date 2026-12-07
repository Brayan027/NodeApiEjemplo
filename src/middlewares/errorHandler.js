/**
 * =============================================================================
 * MIDDLEWARE GLOBAL DE ERRORES (src/middlewares/errorHandler.js)
 * =============================================================================
 *
 * Express reconoce un middleware de errores porque recibe EXACTAMENTE 4
 * parámetros: `(err, req, res, next)`. Debe registrarse SIEMPRE AL FINAL en app.js.
 *
 * ¿QUÉ HACE UN ERROR HANDLER DE PRODUCCIÓN?
 * 1. Traduce errores técnicos conocidos (JSON mal formado, códigos de MySQL
 *    como duplicados o llaves foráneas, errores JWT) a respuestas HTTP correctas.
 * 2. Para errores operacionales (`AppError`), responde con su `statusCode` y mensaje.
 * 3. Para bugs inesperados (500):
 *    - Registra el error completo (con `requestId` y stack) en consola/logs.
 *    - Al cliente NUNCA le expone SQL, rutas de archivos ni stack traces en
 *      producción (evita fugas de información para atacantes).
 * =============================================================================
 */

const env = require('../config/env');
const { AppError } = require('../shared/errors/AppError');
const { sendError } = require('../shared/utils/response');

function mapKnownErrors(err) {
  // 1. Si ya es un AppError nuestro, se respeta tal cual
  if (err instanceof AppError) {
    return err;
  }

  // 2. JSON mal formado enviado por el cliente en el body (ej. falta una coma)
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return new AppError('El cuerpo de la petición no es un JSON válido.', 400, 'INVALID_JSON');
  }

  // 3. Payload demasiado grande (supera el límite configurado en express.json)
  if (err.type === 'entity.too.large') {
    return new AppError(
      'El tamaño del cuerpo excede el límite permitido.',
      413,
      'PAYLOAD_TOO_LARGE'
    );
  }

  // 4. Errores conocidos de MySQL2 traducidos a códigos HTTP reales
  if (err.code === 'ER_DUP_ENTRY') {
    return new AppError('Ya existe un registro con ese valor único.', 409, 'DUPLICATE_ENTRY');
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
    return new AppError(
      'Operación rechazada por restricción de relación (llave foránea).',
      409,
      'FOREIGN_KEY_CONSTRAINT'
    );
  }
  if (err.code === 'ER_DATA_TOO_LONG') {
    return new AppError(
      'Uno de los campos excede la longitud máxima permitida en base de datos.',
      400,
      'DATA_TOO_LONG'
    );
  }
  if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
    return new AppError(
      'La base de datos no está disponible en este momento.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }

  return null;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  const mappedError = mapKnownErrors(err);

  if (mappedError && mappedError.isOperational) {
    // En desarrollo es útil ver también los 4xx para depurar; en test silenciamos ruido
    if (!env.isTest && mappedError.statusCode >= 500) {
      console.error(`[ERROR ${res.locals.requestId}]`, err);
    }

    return sendError(res, {
      status: mappedError.statusCode,
      code: mappedError.code,
      message: mappedError.message,
      details: mappedError.details,
    });
  }

  // Error NO controlado (bug real o fallo inesperado de infraestructura)
  if (!env.isTest) {
    console.error(`[UNEXPECTED ERROR ${res.locals.requestId}]`, {
      method: req.method,
      url: req.originalUrl,
      message: err.message,
      code: err.code,
      stack: err.stack,
    });
  }

  return sendError(res, {
    status: 500,
    code: 'INTERNAL_ERROR',
    // En producción ocultamos el detalle interno; en desarrollo lo mostramos para depurar
    message: env.isProd ? 'Error interno del servidor.' : err.message || 'Error interno.',
  });
}

module.exports = errorHandler;
