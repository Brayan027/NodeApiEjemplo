/**
 * =============================================================================
 * JERARQUÍA DE ERRORES DE DOMINIO (src/shared/errors/AppError.js)
 * =============================================================================
 *
 * ¿POR QUÉ CREAR CLASES DE ERROR PROPIAS?
 * En backend existen DOS tipos muy distintos de errores:
 *
 * 1. ERRORES OPERACIONALES (isOperational = true):
 *    Son esperados y parte normal del negocio:
 *    - El cliente mandó un email inválido (400 Bad Request)
 *    - No envió token o el token expiró (401 Unauthorized)
 *    - No tiene permiso de admin para borrar (403 Forbidden)
 *    - Pidió un cliente con id 999 que no existe (404 Not Found)
 *    - Intentó registrar un email ya existente (409 Conflict)
 *    -> A estos SÍ les devolvemos un mensaje claro al cliente.
 *
 * 2. ERRORES DE PROGRAMACIÓN / BUGS (isOperational = false):
 *    Un TypeError, un fallo de SQL, memoria agotada, DB caída...
 *    -> Se registran en el log del servidor, pero al cliente SOLO se le dice
 *       "Error interno del servidor" (500), NUNCA detalles internos.
 * =============================================================================
 */

class AppError extends Error {
  /**
   * @param {string} message - Mensaje legible para el cliente
   * @param {number} statusCode - Código de estado HTTP (400, 401, 404, etc.)
   * @param {string} code - Código interno estable (ej. 'NOT_FOUND') útil para el frontend
   * @param {unknown} [details=null] - Detalles opcionales (ej. errores por campo)
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    // Captura un stack trace limpio sin incluir el constructor de AppError
    Error.captureStackTrace(this, this.constructor);
  }
}

class BadRequestError extends AppError {
  constructor(message = 'Solicitud inválida', details = null) {
    super(message, 400, 'BAD_REQUEST', details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'No autenticado. Inicia sesión para continuar.') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'No tienes permisos para realizar esta acción.') {
    super(message, 403, 'FORBIDDEN');
  }
}

class NotFoundError extends AppError {
  constructor(message = 'El recurso solicitado no existe.') {
    super(message, 404, 'NOT_FOUND');
  }
}

class ConflictError extends AppError {
  constructor(message = 'Conflicto con el estado actual del recurso.') {
    super(message, 409, 'CONFLICT');
  }
}

module.exports = {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
};
