-- =============================================================================
-- ESQUEMA SQL DE LA SANTA BIBLIA BACKEND (sql/schema.sql)
-- =============================================================================
-- Conceptos SQL profesionales aplicados aquí:
-- 1. `CREATE TABLE IF NOT EXISTS`: script idempotente (puedes ejecutarlo varias
--    veces sin borrar tus datos actuales).
-- 2. `UNIQUE` en `usuarios.email`: garantiza a nivel de motor de DB que jamás
--    existan dos cuentas con el mismo correo (incluso bajo concurrencia).
-- 3. `ENUM('user', 'admin')`: restringe roles válidos desde la base de datos.
-- 4. `INDEX`: acelera búsquedas y consultas por cliente/fecha en auditoría.
-- 5. `FOREIGN KEY ... ON DELETE SET NULL`: mantiene integridad referencial sin
--    perder el historial de auditoría si un usuario es eliminado.
-- =============================================================================

-- 1. Tabla principal de clientes (100% compatible con tu tabla existente)
CREATE TABLE IF NOT EXISTS clientes (
  id INT NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(40) NOT NULL,
  edad INT NULL,
  profesion VARCHAR(100) NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabla de usuarios para Autenticación (JWT + bcrypt) y Roles (RBAC)
CREATE TABLE IF NOT EXISTS usuarios (
  id INT NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(60) NOT NULL,
  email VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabla de auditoría (escrita dentro de transacciones ACID con `clientes`)
-- Nota: `cliente_id` NO lleva ON DELETE CASCADE para conservar el registro
-- histórico incluso después de eliminar un cliente.
CREATE TABLE IF NOT EXISTS auditoria_clientes (
  id INT NOT NULL AUTO_INCREMENT,
  cliente_id INT NOT NULL,
  accion ENUM('CREAR', 'ACTUALIZAR', 'ELIMINAR') NOT NULL,
  usuario_id INT NULL,
  detalle TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_auditoria_cliente_id (cliente_id),
  KEY idx_auditoria_created_at (created_at),
  CONSTRAINT fk_auditoria_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
