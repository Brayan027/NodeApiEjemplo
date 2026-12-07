/**
 * =============================================================================
 * RATE LIMITING (src/middlewares/rateLimiter.js)
 * =============================================================================
 *
 * ¿POR QUÉ NECESITAS RATE LIMITING EN PRODUCCIÓN?
 * Sin límite de peticiones por IP:
 * - Un atacante puede probar 10,000 contraseñas por minuto en `/api/auth/login`
 *   (ataque de fuerza bruta).
 * - Un script mal hecho o un bot puede tumbar tu servidor o tu MySQL saturando
 *   tus endpoints (ataque DoS).
 *
 * Estrategia profesional en dos niveles:
 * 1. `globalLimiter`: límite razonable para toda la API (ej. 100 req / 15 min).
 * 2. `authLimiter`: límite MUY estricto solo para login/registro (ej. 10 req / 15 min).
 *
 * Nota de arquitectura a gran escala:
 * Este limiter guarda el conteo en memoria (perfecto para 1 servidor). Cuando
 * escales a múltiples instancias detrás de un Load Balancer, se conecta un
 * store compartido con **Redis** (`rate-limit-redis`).
 * =============================================================================
 */

const rateLimit = require('express-rate-limit');
const env = require('../config/env');

// En pruebas automatizadas (NODE_ENV=test) no queremos bloquear la suite de tests
const skipInTest = () => env.isTest;

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // Ventana de 15 minutos
  limit: 100, // Máximo 100 peticiones por IP cada 15 min
  standardHeaders: 'draft-8', // Devuelve cabeceras estándar RateLimit-*
  legacyHeaders: false,
  skip: skipInTest,
  handler: (_req, res) => {
    res.status(429).json({
      ok: false,
      status: 429,
      code: 'TOO_MANY_REQUESTS',
      message: 'Demasiadas peticiones desde esta IP. Intenta de nuevo en unos minutos.',
      requestId: res.locals.requestId,
    });
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // Ventana de 15 minutos
  limit: 10, // Máximo 10 intentos de login/registro cada 15 min por IP
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: skipInTest,
  handler: (_req, res) => {
    res.status(429).json({
      ok: false,
      status: 429,
      code: 'TOO_MANY_AUTH_ATTEMPTS',
      message: 'Demasiados intentos de autenticación. Espera 15 minutos e intenta otra vez.',
      requestId: res.locals.requestId,
    });
  },
});

module.exports = {
  globalLimiter,
  authLimiter,
};
