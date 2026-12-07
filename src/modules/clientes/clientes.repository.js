/**
 * =============================================================================
 * REPOSITORIO DE CLIENTES - SQL SEGURO (src/modules/clientes/clientes.repository.js)
 * =============================================================================
 *
 * CONCEPTOS PRO QUE VERÁS APLICADOS AQUÍ:
 *
 * 1. CONEXIÓN INYECTABLE (`conn = pool`):
 *    Todas las funciones de escritura aceptan un parámetro opcional `conn`.
 *    - Si no se pasa, usan el `pool` normal.
 *    - Si se llama desde `withTransaction(async (conn) => ...)`, usan esa
 *      misma conexión transaccional para garantizar atomicidad ACID.
 *
 * 2. ORDER BY CON ALLOWLIST (Lista Blanca):
 *    En SQL los parámetros `?` solo sirven para VALORES, no para nombres de
 *    columnas ni `ASC`/`DESC`. Por eso NUNCA interpoles `req.query.sortBy`
 *    directamente; tradúcelo SIEMPRE con un diccionario seguro (`SORT_COLUMNS`).
 *
 * 3. PAGINACIÓN REAL CON `Promise.all`:
 *    En vez de traer 100,000 filas de golpe (`SELECT * FROM clientes`), traemos
 *    solo la página solicitada (`LIMIT ? OFFSET ?`) y el conteo total en paralelo.
 * =============================================================================
 */

const { pool } = require('../../db/pool');

// Diccionario allowlist: traduce claves validadas a columnas SQL literales seguras
const SORT_COLUMNS = Object.freeze({
  id: 'id',
  nombre: 'nombre',
  edad: 'edad',
  profesion: 'profesion',
});

const ALLOWED_UPDATE_COLUMNS = Object.freeze(['nombre', 'edad', 'profesion']);

async function findAll({ page, limit, search, profesion, sortBy, order }) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(nombre LIKE ? OR profesion LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern);
  }

  if (profesion) {
    conditions.push('profesion = ?');
    params.push(profesion);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeColumn = SORT_COLUMNS[sortBy] || 'id';
  const safeDirection = order === 'desc' ? 'DESC' : 'ASC';
  const offset = (page - 1) * limit;

  // Ejecutamos el listado paginado y el COUNT(*) en paralelo para ahorrar latencia
  const dataSql = `
    SELECT id, nombre, edad, profesion
    FROM clientes
    ${whereClause}
    ORDER BY ${safeColumn} ${safeDirection}
    LIMIT ? OFFSET ?
  `;
  const countSql = `
    SELECT COUNT(*) AS total
    FROM clientes
    ${whereClause}
  `;

  // Nota: usamos `pool.query` en la consulta con LIMIT/OFFSET porque en algunas
  // versiones de MySQL/MariaDB el protocolo binario de `execute` rechaza enteros
  // en LIMIT/OFFSET; `pool.query` igual escapa `?` de forma segura.
  const [[rows], [countRows]] = await Promise.all([
    pool.query(dataSql, [...params, limit, offset]),
    pool.query(countSql, params),
  ]);

  return {
    items: rows,
    total: Number(countRows[0].total),
  };
}

async function findById(id, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT id, nombre, edad, profesion
     FROM clientes
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function create({ nombre, edad = null, profesion = null }, conn = pool) {
  const [result] = await conn.execute(
    `INSERT INTO clientes (nombre, edad, profesion)
     VALUES (?, ?, ?)`,
    [nombre, edad, profesion]
  );

  return findById(result.insertId, conn);
}

async function update(id, fields, conn = pool) {
  const setClauses = [];
  const values = [];

  // Filtramos contra ALLOWED_UPDATE_COLUMNS como segunda línea de defensa
  for (const col of ALLOWED_UPDATE_COLUMNS) {
    if (Object.prototype.hasOwnProperty.call(fields, col) && fields[col] !== undefined) {
      setClauses.push(`${col} = ?`);
      values.push(fields[col]);
    }
  }

  if (setClauses.length === 0) {
    return findById(id, conn);
  }

  values.push(id);

  await conn.execute(
    `UPDATE clientes
     SET ${setClauses.join(', ')}
     WHERE id = ?`,
    values
  );

  return findById(id, conn);
}

async function remove(id, conn = pool) {
  const [result] = await conn.execute(
    `DELETE FROM clientes
     WHERE id = ?`,
    [id]
  );
  // affectedRows indica si realmente se eliminó una fila (1) o no existía (0)
  return result.affectedRows > 0;
}

/**
 * Registra en `auditoria_clientes` quién hizo qué acción sobre un cliente.
 * Se ejecuta dentro de la misma transacción que crear/actualizar/eliminar.
 */
async function insertAudit({ clienteId, accion, usuarioId, detalle }, conn = pool) {
  await conn.execute(
    `INSERT INTO auditoria_clientes (cliente_id, accion, usuario_id, detalle)
     VALUES (?, ?, ?, ?)`,
    [clienteId, accion, usuarioId, JSON.stringify(detalle)]
  );
}

async function findAuditByClienteId(clienteId) {
  const [rows] = await pool.execute(
    `SELECT a.id, a.cliente_id, a.accion, a.detalle, a.created_at,
            u.id AS usuario_id, u.nombre AS usuario_nombre, u.email AS usuario_email
     FROM auditoria_clientes a
     LEFT JOIN usuarios u ON u.id = a.usuario_id
     WHERE a.cliente_id = ?
     ORDER BY a.created_at DESC, a.id DESC`,
    [clienteId]
  );
  return rows;
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  remove,
  insertAudit,
  findAuditByClienteId,
};
