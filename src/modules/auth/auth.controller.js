/**
 * =============================================================================
 * CONTROLADOR DE AUTH - CAPA HTTP (src/modules/auth/auth.controller.js)
 * =============================================================================
 *
 * REGLA DE LA CAPA CONTROLLER:
 * - Solo traduce HTTP <-> Servicio.
 * - Lee `req.validated` (ya validado por Zod) o `req.user` (ya verificado por JWT).
 * - Llama al servicio.
 * - Devuelve el código HTTP correcto (`201 Created` al crear, `200 OK` al leer/login).
 * - CERO consultas SQL, CERO `bcrypt`, CERO lógica de negocio aquí.
 * =============================================================================
 */

const { authService } = require('./auth.service');
const asyncHandler = require('../../shared/utils/asyncHandler');
const { sendSuccess } = require('../../shared/utils/response');

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.validated.body);

  return sendSuccess(res, {
    status: 201, // 201 Created: recurso creado con éxito
    message: 'Usuario registrado con éxito',
    data: result,
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.validated.body);

  return sendSuccess(res, {
    status: 200,
    message: 'Inicio de sesión exitoso',
    data: result,
  });
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(req.user.id);

  return sendSuccess(res, {
    status: 200,
    message: 'Perfil obtenido con éxito',
    data: user,
  });
});

module.exports = {
  register,
  login,
  me,
};
