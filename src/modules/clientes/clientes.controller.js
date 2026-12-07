/**
 * =============================================================================
 * CONTROLADOR DE CLIENTES - CAPA HTTP (src/modules/clientes/clientes.controller.js)
 * =============================================================================
 *
 * Fíjate en la limpieza y legibilidad: cada método tiene 4-8 líneas.
 * No hay `try/catch` repetidos (los maneja `asyncHandler`), no hay SQL, no hay
 * validaciones manuales (las hizo Zod antes) y cada operación devuelve el código
 * HTTP exacto del estándar REST.
 * =============================================================================
 */

const { clientesService } = require('./clientes.service');
const asyncHandler = require('../../shared/utils/asyncHandler');
const { sendSuccess } = require('../../shared/utils/response');

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await clientesService.list(req.validated.query);

  return sendSuccess(res, {
    status: 200,
    message: 'Clientes obtenidos con éxito',
    data: items,
    meta,
  });
});

const getById = asyncHandler(async (req, res) => {
  const cliente = await clientesService.getById(req.validated.params.id);

  return sendSuccess(res, {
    status: 200,
    message: 'Cliente obtenido con éxito',
    data: cliente,
  });
});

const create = asyncHandler(async (req, res) => {
  const created = await clientesService.create(req.validated.body, req.user);

  return sendSuccess(res, {
    status: 201, // 201 Created: estándar REST al crear un recurso nuevo
    message: 'Cliente creado con éxito',
    data: created,
  });
});

const replace = asyncHandler(async (req, res) => {
  const updated = await clientesService.update(
    req.validated.params.id,
    req.validated.body,
    req.user
  );

  return sendSuccess(res, {
    status: 200,
    message: 'Cliente reemplazado con éxito',
    data: updated,
  });
});

const updatePartial = asyncHandler(async (req, res) => {
  const updated = await clientesService.update(
    req.validated.params.id,
    req.validated.body,
    req.user
  );

  return sendSuccess(res, {
    status: 200,
    message: 'Cliente actualizado con éxito',
    data: updated,
  });
});

const remove = asyncHandler(async (req, res) => {
  const deleted = await clientesService.remove(req.validated.params.id, req.user);

  return sendSuccess(res, {
    status: 200,
    message: 'Cliente eliminado con éxito',
    data: deleted,
  });
});

const getHistory = asyncHandler(async (req, res) => {
  const history = await clientesService.getHistory(req.validated.params.id);

  return sendSuccess(res, {
    status: 200,
    message: 'Historial de auditoría obtenido con éxito',
    data: history,
  });
});

module.exports = {
  list,
  getById,
  create,
  replace,
  updatePartial,
  remove,
  getHistory,
};
