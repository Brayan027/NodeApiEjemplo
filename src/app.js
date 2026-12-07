/**
 * =============================================================================
 * ENSAMBLAJE DE LA APLICACIÓN EXPRESS (src/app.js)
 * =============================================================================
 *
 * ¿POR QUÉ SEPARAR `app.js` DE `index.js`?
 * `app.js` construye y exporta la instancia de Express SIN llamar a `app.listen()`.
 * `index.js` se encarga de abrir el puerto y manejar señales del sistema operativo.
 *
 * Ventaja enorme: en pruebas de integración con **Supertest**, importamos `app`
 * directamente sin ocupar puertos reales ni chocar con un servidor ya encendido.
 *
 * EL ORDEN DE LOS MIDDLEWARES IMPORTA (PIPELINE HTTP):
 * 1. Trazabilidad (`requestId`)
 * 2. Seguridad de cabeceras (`helmet`), `cors` y `globalLimiter`
 * 3. Logs de acceso (`morgan`)
 * 4. Parseo de body con límite de tamaño (`express.json({ limit: '100kb' })`)
 * 5. Rutas de negocio (`/api/health`, `/api/auth`, `/api/clientes`)
 * 6. Manejo de rutas inexistentes (`notFound` -> 404)
 * 7. Middleware global de errores (`errorHandler` -> SIEMPRE AL FINAL)
 * =============================================================================
 */

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const env = require('./config/env');
const requestId = require('./middlewares/requestId');
const { globalLimiter } = require('./middlewares/rateLimiter');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');

const healthRoutes = require('./modules/health/health.routes');
const authRoutes = require('./modules/auth/auth.routes');
const clientesRoutes = require('./modules/clientes/clientes.routes');

const app = express();

// Oculta la cabecera `X-Powered-By: Express` (buena práctica de seguridad)
app.disable('x-powered-by');

// Si despliegas detrás de Nginx, Cloudflare, Railway o Render, confía en el proxy
// para leer correctamente la IP real del cliente en el rate limiter.
app.set('trust proxy', 1);

// 1. Asigna un UUID único a cada petición
app.use(requestId);

// 2. Cabeceras HTTP seguras (XSS, clickjacking, sniffing, HSTS, etc.)
app.use(helmet());

// 3. Control de CORS (qué dominios frontend pueden llamar a esta API)
const allowedOrigins =
  env.app.corsOrigin === '*'
    ? true
    : env.app.corsOrigin.split(',').map((origin) => origin.trim());

app.use(
  cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  })
);

// 4. Límite global de peticiones por IP
app.use(globalLimiter);

// 5. Logging HTTP con Request ID incluido (silenciado en NODE_ENV=test)
morgan.token('req-id', (req) => req.requestId || '-');
if (!env.isTest) {
  const format = env.isProd
    ? ':req-id :remote-addr :method :url :status :res[content-length] - :response-time ms'
    : ':req-id :method :url :status :response-time ms';
  app.use(morgan(format));
}

// 6. Parseo de JSON y formularios con límite de 100kb (evita ataques de RAM con payloads gigantes)
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// 7. Rutas de la API
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/clientes', clientesRoutes);

// 8. Si ninguna ruta coincidió -> 404 JSON
app.use(notFound);

// 9. Captura centralizada de todos los errores -> SIEMPRE ÚLTIMO MIDDLEWARE
app.use(errorHandler);

module.exports = app;
