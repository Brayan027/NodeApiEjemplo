/**
 * =============================================================================
 * REPOSITORIO DE AUTH - CAPA DE DATOS (src/modules/auth/auth.repository.js)
 * =============================================================================
 *
 * REGLA DE LA CAPA REPOSITORY:
 * - SOLO habla SQL con la base de datos.
 * - NO sabe nada de HTTP (`req`, `res`), ni de contraseñas, ni de JWT.
 * - Siempre usa columnas explícitas en `SELECT` (evita `SELECT *` para no
 *   traer accidentalmente `password_hash` donde no se necesita).
 * =============================================================================
 */

const { pool } = require('../../db/pool');

async function findByEmail(email) {
  const [rows] = await pool.execute(
    `SELECT id, nombre, email, password_hash, rol, created_at
     FROM usuarios
     WHERE email = ?
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function findPublicById(id) {
  // Nota: aquí NUNCA seleccionamos `password_hash`
  const [rows] = await pool.execute(
    `SELECT id, nombre, email, rol, created_at
     FROM usuarios
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function create({ nombre, email, passwordHash, rol = 'user' }) {
  const [result] = await pool.execute(
    `INSERT INTO usuarios (nombre, email, password_hash, rol)
     VALUES (?, ?, ?, ?)`,
    [nombre, email, passwordHash, rol]
  );

  return findPublicById(result.insertId);
}

module.exports = {
  findByEmail,
  findPublicById,
  create,
};
