/**
 * =============================================================================
 * ESQUEMAS DE VALIDACIÓN DE AUTH (src/modules/auth/auth.schema.js)
 * =============================================================================
 *
 * Fíjate en un detalle CRÍTICO DE SEGURIDAD en `registerSchema`:
 * NO aceptamos el campo `rol` desde el body.
 * ¿Por qué? Si aceptáramos `rol`, cualquier persona podría registrarse enviando
 * `{ "email": "hacker@x.com", "rol": "admin" }` (vulnerabilidad de Escalada de
 * Privilegios / Mass Assignment).
 * Zod descarta automáticamente cualquier propiedad extra que no esté declarada.
 * =============================================================================
 */

const { z } = require('zod');

const registerSchema = {
  body: z.object({
    nombre: z
      .string({ error: 'El nombre es obligatorio' })
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres')
      .max(60, 'El nombre no puede superar 60 caracteres'),

    email: z
      .string({ error: 'El email es obligatorio' })
      .trim()
      .toLowerCase()
      .email('El formato del email no es válido')
      .max(120, 'El email es demasiado largo'),

    password: z
      .string({ error: 'La contraseña es obligatoria' })
      .min(8, 'La contraseña debe tener al menos 8 caracteres')
      .max(72, 'La contraseña no puede superar 72 caracteres') // Límite técnico de bcrypt
      .regex(/[A-Z]/, 'La contraseña debe incluir al menos una letra mayúscula')
      .regex(/[0-9]/, 'La contraseña debe incluir al menos un número'),
  }),
};

const loginSchema = {
  body: z.object({
    email: z
      .string({ error: 'El email es obligatorio' })
      .trim()
      .toLowerCase()
      .email('El formato del email no es válido'),

    password: z
      .string({ error: 'La contraseña es obligatoria' })
      .min(1, 'La contraseña es obligatoria'),
  }),
};

module.exports = {
  registerSchema,
  loginSchema,
};
