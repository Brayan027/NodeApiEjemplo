/**
 * =============================================================================
 * PUNTO DE ENTRADA DEL SERVIDOR + GRACEFUL SHUTDOWN (src/index.js)
 * =============================================================================
 *
 * ¿QUÉ ES "GRACEFUL SHUTDOWN" (APAGADO ELEGANTE)?
 * Cuando presionas Ctrl+C en local o cuando Docker / Kubernetes / Railway
 * reinicia tu servidor para desplegar una nueva versión, el sistema operativo
 * envía la señal `SIGINT` o `SIGTERM`.
 *
 * - Forma amateur: el proceso muere de golpe, cortando a la mitad peticiones
 *   activas y dejando transacciones abiertas en MySQL.
 * - Forma profesional (aquí abajo):
 *   1. Dejamos de aceptar conexiones HTTP nuevas (`server.close`).
 *   2. Esperamos a que terminen las peticiones en curso.
 *   3. Cerramos limpiamente el pool de MySQL (`closePool`).
 *   4. Salimos con código 0 (o forzamos salida tras 10s si algo quedó colgado).
 * =============================================================================
 */

const env = require('./config/env');
const app = require('./app');
const { checkConnection, closePool } = require('./db/pool');

let server;
let isShuttingDown = false;

async function startServer() {
  try {
    // Verificamos conexión a MySQL al arrancar (Fail-Fast)
    await checkConnection();
    console.log(`✅ MySQL conectado (${env.mysql.host}:${env.mysql.port}/${env.mysql.database})`);
  } catch (err) {
    console.error('❌ No se pudo conectar a MySQL al iniciar:', err.message);
    process.exit(1);
  }

  server = app.listen(env.app.port, () => {
    console.log(`🚀 Servidor escuchando en http://localhost:${env.app.port} [${env.nodeEnv}]`);
    console.log(`🩺 Healthcheck disponible en http://localhost:${env.app.port}/api/health`);
  });
}

async function shutdown(signal, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n🛑 Señal ${signal} recibida. Iniciando apagado limpio (Graceful Shutdown)...`);

  // Red de seguridad: si algo tarda más de 10 segundos en cerrarse, salimos a la fuerza
  const forceTimer = setTimeout(() => {
    console.error('⏱️ Tiempo de apagado agotado. Forzando cierre.');
    process.exit(1);
  }, 10_000);
  forceTimer.unref();

  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      console.log('   - Servidor HTTP cerrado.');
    }

    await closePool();
    console.log('   - Pool de MySQL cerrado.');

    process.exit(exitCode);
  } catch (err) {
    console.error('❌ Error durante el apagado:', err);
    process.exit(1);
  }
}

// Señales estándar del SO (Ctrl+C y reinicios de contenedores/servidores)
process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));

// Errores fatales fuera de Express (promesas sin catch o excepciones no capturadas)
process.on('unhandledRejection', (reason) => {
  console.error('💥 Unhandled Rejection detectado:', reason);
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (err) => {
  console.error('💥 Uncaught Exception detectado:', err);
  shutdown('uncaughtException', 1);
});

startServer();
