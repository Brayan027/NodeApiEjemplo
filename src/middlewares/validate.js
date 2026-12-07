/**
 * =============================================================================
 * MIDDLEWARE DE VALIDACIÓN CON ZOD (src/middlewares/validate.js)
 * =============================================================================
 *
 * REGLA #1 DE SEGURIDAD EN BACKEND:
 * "NUNCA confíes en lo que envía el cliente."
 *
 * ¿Qué hace este middleware ANTES de llegar al controlador?
 * 1. Valida tipos, rangos y formatos de `req.body`, `req.params` y `req.query`.
 * 2. Transforma tipos automáticamente (ej. "42" en `:id` -> número `42`).
 * 3. ELIMINA campos extra no declarados en el esquema (previene ataques de
 *    Mass Assignment, donde alguien envía `rol: "admin"` en un JSON).
 * 4. Si algo falla, corta la petición y devuelve un 400 Bad Request con la lista
 *    exacta de campos erróneos, sin tocar jamás la base de datos.
 *
 * DETALLE MODERNO (Express 5):
 * En Express 5, `req.query` es una propiedad de solo lectura (getter), así que
 * reasignar `req.query = ...` lanza un TypeError. Por eso guardamos los datos
 * limpios y validados en `req.validated = { body, params, query }`.
 * =============================================================================
 */

const { BadRequestError } = require('../shared/errors/AppError');

/**
 * Crea un middleware Express que valida body, params y/o query con esquemas Zod.
 * @param {{ body?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny }} schemas
 */
function validate(schemas) {
  return function validateMiddleware(req, _res, next) {
    const errors = [];
    req.validated = req.validated || {};

    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part]);

      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            location: part,
            field: issue.path.join('.') || part,
            message: issue.message,
          });
        }
      } else {
        // Guardamos solo los datos ya validados, convertidos y filtrados
        req.validated[part] = result.data;
      }
    }

    if (errors.length > 0) {
      return next(new BadRequestError('Los datos enviados no son válidos.', errors));
    }

    return next();
  };
}

module.exports = validate;
