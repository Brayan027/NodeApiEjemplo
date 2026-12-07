/**
 * =============================================================================
 * WRAPPER ASYNC HANDLER (src/shared/utils/asyncHandler.js)
 * =============================================================================
 *
 * ¿QUÉ RESUELVE ESTO?
 * En Express 4, si una función `async` lanzaba un error sin `try/catch`, la
 * petición se quedaba colgada para siempre porque Express 4 no capturaba
 * promesas rechazadas.
 *
 * En Express 5 (el que tienes instalado) ya las captura automáticamente, PERO
 * mantener `asyncHandler` es una excelente práctica:
 * 1. Hace explícito que cualquier excepción pasa directo al `errorHandler`.
 * 2. Evita repetir `try { ... } catch (err) { next(err); }` en cada controller.
 * 3. Tu código funciona idéntico tanto en Express 4 como en Express 5.
 * =============================================================================
 */

function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
