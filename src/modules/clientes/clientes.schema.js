/**
 * =============================================================================
 * ESQUEMAS DE VALIDACIÓN DE CLIENTES (src/modules/clientes/clientes.schema.js)
 * =============================================================================
 *
 * Aquí definimos los contratos EXACTOS que acepta cada endpoint de `/api/clientes`.
 * Los límites coinciden con tu tabla real de MySQL:
 * - `nombre`: VARCHAR(40) NOT NULL
 * - `edad`: INT NULL
 * - `profesion`: VARCHAR(100) NULL
 *
 * Fíjate en la diferencia entre PUT y PATCH (estándar REST real):
 * - PUT `/api/clientes/:id`   -> Reemplaza el recurso completo (`nombre` obligatorio).
 * - PATCH `/api/clientes/:id` -> Actualiza solo los campos que envíes (al menos 1).
 * =============================================================================
 */

const { z } = require('zod');

const idParam = z.object({
  id: z.coerce
    .number({ error: 'El id debe ser un número entero positivo' })
    .int('El id debe ser un número entero')
    .positive('El id debe ser mayor a 0'),
});

const clienteFields = {
  nombre: z
    .string({ error: 'El nombre es obligatorio' })
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(40, 'El nombre no puede superar 40 caracteres'),

  edad: z.coerce
    .number({ error: 'La edad debe ser un número' })
    .int('La edad debe ser un número entero')
    .min(0, 'La edad no puede ser negativa')
    .max(120, 'La edad no puede superar 120 años')
    .nullable()
    .optional(),

  profesion: z
    .string({ error: 'La profesión debe ser texto' })
    .trim()
    .max(100, 'La profesión no puede superar 100 caracteres')
    .nullable()
    .optional(),
};

// GET /api/clientes?page=1&limit=10&search=ana&profesion=dev&sortBy=nombre&order=asc
const listClientesSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    // NUNCA permitas un limit infinito: protege tu RAM y MySQL acotándolo a 100
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(100).optional(),
    profesion: z.string().trim().max(100).optional(),
    // Lista blanca estricta de columnas ordenables (evita SQL Injection en ORDER BY)
    sortBy: z.enum(['id', 'nombre', 'edad', 'profesion']).default('id'),
    order: z.enum(['asc', 'desc']).default('asc'),
  }),
};

const clienteIdParamSchema = {
  params: idParam,
};

const createClienteSchema = {
  body: z.object({
    nombre: clienteFields.nombre,
    edad: clienteFields.edad,
    profesion: clienteFields.profesion,
  }),
};

// PUT: reemplazo completo
const replaceClienteSchema = {
  params: idParam,
  body: z.object({
    nombre: clienteFields.nombre,
    edad: clienteFields.edad.transform((v) => (v === undefined ? null : v)),
    profesion: clienteFields.profesion.transform((v) => (v === undefined ? null : v)),
  }),
};

// PATCH: actualización parcial (exige al menos un campo para no hacer UPDATE vacío)
const updateClienteSchema = {
  params: idParam,
  body: z
    .object({
      nombre: clienteFields.nombre.optional(),
      edad: clienteFields.edad,
      profesion: clienteFields.profesion,
    })
    .refine((obj) => Object.keys(obj).length > 0, {
      message: 'Debes enviar al menos un campo para actualizar (nombre, edad o profesion).',
    }),
};

module.exports = {
  listClientesSchema,
  clienteIdParamSchema,
  createClienteSchema,
  replaceClienteSchema,
  updateClienteSchema,
};
