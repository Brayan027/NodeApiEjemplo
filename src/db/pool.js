/**
 * =============================================================================
 * POOL DE CONEXIONES MYSQL2 + TRANSACCIONES ACID (src/db/pool.js)
 * =============================================================================
 *
 * ¿POR QUÉ `mysql2/promise` + `createPool` EN LUGAR DE `mysql` + `createConnection`?
 *
 * 1. CONCURRENCIA REAL (Connection Pool):
 *    Una sola conexión (`createConnection`) atiende consultas en fila de a una
 *    y, si se cae, tumba el servidor. Un Pool mantiene varias conexiones vivas
 *    reutilizables (ej. 10) para atender múltiples usuarios al mismo tiempo y
 *    reconecta automáticamente si una conexión muere.
 *
 * 2. PROMESAS NATIVAS:
 *    Con `mysql2/promise` ya no necesitas envolver cada query en `new Promise`.
 *    Solo haces `const [rows] = await pool.execute(sql, params)`.
 *
 * 3. SENTENCIAS PREPARADAS (`pool.execute`):
 *    Separa el código SQL de los datos del usuario (`?`). Esto hace IMPOSIBLE
 *    la inyección SQL en los valores y además MySQL cachea el plan de consulta.
 *
 * 4. TRANSACCIONES ACID (`withTransaction`):
 *    Cuando una operación toca 2 o más tablas (ej. crear un cliente Y guardar
 *    su auditoría, o descontar inventario Y crear factura), debe ser TODO O NADA:
 *    - Si todo sale bien -> COMMIT (se guardan todos los cambios juntos).
 *    - Si falla cualquier paso -> ROLLBACK (se deshace todo, cero datos corruptos).
 * =============================================================================
 */

const mysql = require('mysql2/promise');
const env = require('../config/env');

const pool = mysql.createPool({
  host: env.mysql.host,
  port: env.mysql.port,
  user: env.mysql.user,
  password: env.mysql.password,
  database: env.mysql.database,

  // Si las 10 conexiones están ocupadas, las nuevas peticiones esperan en cola
  waitForConnections: true,
  connectionLimit: env.mysql.connectionLimit,
  // Límite de peticiones en espera (0 = sin límite; en alta carga conviene acotarlo)
  queueLimit: 50,

  // Mantiene viva la conexión TCP para evitar cortes por inactividad
  enableKeepAlive: true,
  keepAliveInitialDelay: 10_000,

  // Timezone UTC recomendada en backends serios para evitar bugs de horarios
  timezone: 'Z',
});

/**
 * Ejecuta una función dentro de una transacción SQL (ACID).
 * Garantiza SIEMPRE liberar la conexión de vuelta al pool en el bloque `finally`,
 * incluso si ocurre un error (si olvidas `connection.release()`, el pool se agota
 * y tu API deja de responder).
 *
 * @template T
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<T>} callback
 * @returns {Promise<T>}
 */
async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    // CRÍTICO: siempre devolver la conexión al pool
    connection.release();
  }
}

/**
 * Verifica que MySQL esté respondiendo. Se usa al arrancar y en GET /api/health.
 */
async function checkConnection() {
  const [rows] = await pool.query('SELECT 1 AS alive');
  return rows[0]?.alive === 1;
}

/**
 * Cierra todas las conexiones limpiamente durante un Graceful Shutdown.
 */
async function closePool() {
  await pool.end();
}

module.exports = {
  pool,
  withTransaction,
  checkConnection,
  closePool,
};
