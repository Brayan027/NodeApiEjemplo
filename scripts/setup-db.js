/**
 * =============================================================================
 * SCRIPT DE INICIALIZACIÓN DE BASE DE DATOS (scripts/setup-db.js)
 * =============================================================================
 *
 * Uso: `npm run db:setup`
 * Ejecuta `sql/schema.sql` de forma idempotente (no borra tus datos existentes)
 * y crea las tablas `clientes`, `usuarios` y `auditoria_clientes` si no existen.
 * =============================================================================
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../src/config/env');

async function setupDatabase() {
  const schemaPath = path.join(__dirname, '..', 'sql', 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  // Solo en scripts de migración/setup habilitamos `multipleStatements: true`.
  // En el pool principal de la API (src/db/pool.js) SIEMPRE queda en `false`
  // para prevenir ataques de inyección SQL encadenados (`; DROP TABLE ...`).
  const connection = await mysql.createConnection({
    host: env.mysql.host,
    port: env.mysql.port,
    user: env.mysql.user,
    password: env.mysql.password,
    database: env.mysql.database,
    multipleStatements: true,
  });

  try {
    await connection.query(sql);
    console.log(`✅ Esquema aplicado correctamente en la base de datos "${env.mysql.database}".`);
  } finally {
    await connection.end();
  }
}

setupDatabase().catch((err) => {
  console.error('❌ Error al aplicar sql/schema.sql:', err.message);
  process.exit(1);
});
