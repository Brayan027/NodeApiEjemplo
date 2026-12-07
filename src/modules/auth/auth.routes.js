/**
 * =============================================================================
 * RUTAS DE AUTH (src/modules/auth/auth.routes.js)
 * =============================================================================
 *
 * Mira qué limpia se lee una ruta profesional (parece un índice del sistema):
 *   ruta -> [rate limiter] -> [autenticación] -> [validación Zod] -> controlador
 * =============================================================================
 */

const express = require('express');
const controller = require('./auth.controller');
const { registerSchema, loginSchema } = require('./auth.schema');
const validate = require('../../middlewares/validate');
const { authenticate } = require('../../middlewares/auth');
const { authLimiter } = require('../../middlewares/rateLimiter');

const router = express.Router();

// POST /api/auth/register -> Registro de nuevo usuario (con límite anti-spam)
router.post('/register', authLimiter, validate(registerSchema), controller.register);

// POST /api/auth/login -> Login y emisión de JWT (con límite anti-fuerza bruta)
router.post('/login', authLimiter, validate(loginSchema), controller.login);

// GET /api/auth/me -> Devuelve el perfil del usuario dueño del JWT
router.get('/me', authenticate, controller.me);

module.exports = router;
