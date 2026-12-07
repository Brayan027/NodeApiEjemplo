/**
 * =============================================================================
 * AUTENTICACIÓN (JWT) Y AUTORIZACIÓN POR ROLES (RBAC) (src/middlewares/auth.js)
 * =============================================================================
 *
 * DIFERENCIA CLAVE QUE TODO BACKEND DEBE DOMINAR:
 *
 * 1. AUTENTICACIÓN (401 Unauthorized) -> "¿QUIÉN ERES?"
 *    Verifica que el cliente envíe un token JWT válido y no expirado en:
 *    Header `Authorization: Bearer <token>`
 *
 * 2. AUTORIZACIÓN (403 Forbidden) -> "¿TIENES PERMISO PARA ESTO?"
 *    Ya sabemos quién eres (pasaste `authenticate`), ahora comprobamos si tu
 *    rol (`admin`, `user`, etc.) está autorizado para esta ruta.
 *
 * Ejemplo de uso en una ruta:
 *   router.delete('/:id', authenticate, authorize('admin'), controller.remove);
 * =============================================================================
 */

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { UnauthorizedError, ForbiddenError } = require('../shared/errors/AppError');

/**
 * Middleware de autenticación: valida el JWT y adjunta `req.user`.
 */
function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(
      new UnauthorizedError('Falta el token de acceso. Envía Authorization: Bearer <token>.')
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new UnauthorizedError('Token de acceso vacío.'));
  }

  try {
    // jwt.verify valida tanto la firma criptográfica como la fecha de expiración (exp)
    const payload = jwt.verify(token, env.jwt.secret);

    // Adjuntamos el usuario autenticado a `req` para usarlo en controladores/servicios
    req.user = {
      id: Number(payload.sub),
      email: payload.email,
      rol: payload.rol,
    };

    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new UnauthorizedError('Tu sesión expiró. Vuelve a iniciar sesión.'));
    }
    return next(new UnauthorizedError('Token inválido o manipulado.'));
  }
}

/**
 * Middleware de autorización basado en roles (RBAC).
 * @param  {...string} allowedRoles - Lista de roles permitidos, ej. ('admin', 'editor')
 */
function authorize(...allowedRoles) {
  return function authorizeMiddleware(req, _res, next) {
    if (!req.user) {
      return next(new UnauthorizedError('Debes iniciar sesión primero.'));
    }

    if (!allowedRoles.includes(req.user.rol)) {
      return next(
        new ForbiddenError(
          `Acceso denegado. Esta operación requiere uno de estos roles: ${allowedRoles.join(', ')}.`
        )
      );
    }

    return next();
  };
}

module.exports = {
  authenticate,
  authorize,
};
