/**
 * =============================================================================
 * SERVICIO DE AUTH - LÓGICA DE NEGOCIO (src/modules/auth/auth.service.js)
 * =============================================================================
 *
 * REGLA DE LA CAPA SERVICE:
 * - Aquí vive TODA la lógica de negocio (reglas, hashing, firmar JWT, validar
 *   duplicados).
 * - NO depende de Express (`req` / `res`). Si mañana cambias Express por Fastify,
 *   GraphQL o una CLI, esta capa sigue funcionando sin cambiar una sola línea.
 *
 * BUENAS PRÁCTICAS DE SEGURIDAD IMPLEMENTADAS AQUÍ:
 * 1. `bcrypt.hash(password, 10)`: el factor de costo 10 añade un "salt" único
 *    automático y hace el hash lento a propósito para frenar ataques por fuerza bruta.
 * 2. Anti-enumeración de usuarios: en `login`, devolvemos el MISMO error genérico
 *    si falla el email o la contraseña, para que un atacante no pueda descubrir
 *    qué correos existen en tu base de datos.
 * 3. Jamás incluimos `password_hash` ni datos sensibles en el JWT (un JWT está
 *    FIRMADO, NO cifrado: cualquiera puede decodificar su payload en Base64).
 * =============================================================================
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const authRepository = require('./auth.repository');
const {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} = require('../../shared/errors/AppError');

const BCRYPT_SALT_ROUNDS = 10;

// Hash dummy para igualar tiempos de respuesta cuando el email no existe
// (mitiga ataques de timing / enumeración de usuarios)
const DUMMY_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8d7E0y2z0Z5J0e6W9uR8q7Y6X5W4V2';

function signToken(user) {
  // `sub` (Subject) es el claim estándar RFC 7519 para el ID del usuario
  return jwt.sign(
    {
      sub: String(user.id),
      email: user.email,
      rol: user.rol,
    },
    env.jwt.secret,
    {
      expiresIn: env.jwt.expiresIn,
      algorithm: 'HS256',
    }
  );
}

/**
 * Factory con Inyección de Dependencias:
 * Permite pasar un repositorio falso (mock) en pruebas unitarias sin tocar MySQL.
 */
function createAuthService(repo = authRepository) {
  async function register({ nombre, email, password }) {
    const existing = await repo.findByEmail(email);
    if (existing) {
      throw new ConflictError('Ya existe una cuenta registrada con ese email.');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    // Todo registro público SIEMPRE nace con rol 'user' (principio de mínimo privilegio)
    const user = await repo.create({
      nombre,
      email,
      passwordHash,
      rol: 'user',
    });

    const token = signToken(user);

    return { user, token };
  }

  async function login({ email, password }) {
    const userWithHash = await repo.findByEmail(email);

    // Aunque no exista el usuario, ejecutamos bcrypt.compare contra un hash falso
    // para que el tiempo de respuesta sea parecido y no revele si el email existe.
    const hashToCompare = userWithHash ? userWithHash.password_hash : DUMMY_HASH;
    const isPasswordValid = await bcrypt.compare(password, hashToCompare);

    if (!userWithHash || !isPasswordValid) {
      throw new UnauthorizedError('Credenciales inválidas.');
    }

    // Construimos explícitamente el objeto seguro SIN password_hash
    const user = {
      id: userWithHash.id,
      nombre: userWithHash.nombre,
      email: userWithHash.email,
      rol: userWithHash.rol,
      created_at: userWithHash.created_at,
    };

    const token = signToken(user);

    return { user, token };
  }

  async function getProfile(userId) {
    const user = await repo.findPublicById(userId);
    if (!user) {
      throw new NotFoundError('Usuario no encontrado.');
    }
    return user;
  }

  return {
    register,
    login,
    getProfile,
  };
}

module.exports = {
  createAuthService,
  authService: createAuthService(),
};
