/**
 * =============================================================================
 * CONFIGURACIÓN CENTRALIZADA CON VALIDACIÓN "FAIL-FAST" (src/config/env.js)
 * =============================================================================
 *
 * ¿POR QUÉ EXISTE ESTE ARCHIVO?
 * En proyectos amateur, se escribe `process.env.MYSQL_HOST` por todas partes.
 * El problema: si te falta una variable en el servidor de producción, la app
 * arranca "aparentemente bien" y explota 2 horas después cuando un usuario
 * intenta hacer login o guardar un dato.
 *
 * PATRÓN "FAIL-FAST" (Fallar rápido):
 * Al arrancar la app, validamos TODAS las variables de entorno con Zod.
 * Si falta alguna o tiene un formato inválido (ej. un PORT que no es número
 * o un JWT_SECRET muy corto), el proceso se detiene de inmediato con un
 * mensaje clarísimo diciendo exactamente qué falta.
 * =============================================================================
 */

const dotenv = require('dotenv');
const { z } = require('zod');

// Carga las variables desde el archivo .env hacia process.env
dotenv.config({ quiet: true });

// Esquema que define el contrato obligatorio del entorno
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  // z.coerce.number() convierte el texto de .env ("4000") a número (4000)
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  CORS_ORIGIN: z.string().min(1).default('*'),

  // Base de datos MySQL
  MYSQL_HOST: z.string().min(1, 'MYSQL_HOST es obligatorio'),
  MYSQL_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  MYSQL_USER: z.string().min(1, 'MYSQL_USER es obligatorio'),
  // En local muchos usan MySQL sin contraseña, por eso permitimos string vacío
  MYSQL_PASSWORD: z.string().default(''),
  MYSQL_DATABASE: z.string().min(1, 'MYSQL_DATABASE es obligatorio'),
  MYSQL_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(100).default(10),

  // Seguridad JWT: mínimo 32 caracteres para resistir ataques de fuerza bruta
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET debe tener al menos 32 caracteres para ser seguro'),
  JWT_EXPIRES_IN: z.string().min(1).default('2h'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Error en la configuración de variables de entorno (.env):');
  for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  }
  // Código de salida distinto de 0 indica fallo a Docker / PM2 / CI-CD
  process.exit(1);
}

const data = parsed.data;

// Object.freeze evita que alguien modifique la configuración por accidente en runtime
const env = Object.freeze({
  nodeEnv: data.NODE_ENV,
  isProd: data.NODE_ENV === 'production',
  isDev: data.NODE_ENV === 'development',
  isTest: data.NODE_ENV === 'test',
  app: Object.freeze({
    port: data.PORT,
    corsOrigin: data.CORS_ORIGIN,
  }),
  mysql: Object.freeze({
    host: data.MYSQL_HOST,
    port: data.MYSQL_PORT,
    user: data.MYSQL_USER,
    password: data.MYSQL_PASSWORD,
    database: data.MYSQL_DATABASE,
    connectionLimit: data.MYSQL_CONNECTION_LIMIT,
  }),
  jwt: Object.freeze({
    secret: data.JWT_SECRET,
    expiresIn: data.JWT_EXPIRES_IN,
  }),
});

module.exports = env;
