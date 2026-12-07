/**
 * =============================================================================
 * RUTAS DE CLIENTES - API REST REAL (src/modules/clientes/clientes.routes.js)
 * =============================================================================
 *
 * COMPARACIÓN CON EL PROYECTO ANTERIOR:
 * Antes:
 *   - `PUT /:eliminar` para borrar (incorrecto)
 *   - `POST /` con `id: 0` para crear o `id > 0` para editar (mezclado)
 *   - Sin autenticación ni control de roles
 *
 * Ahora (REST profesional + JWT + RBAC + Zod):
 *   - `GET    /api/clientes`               -> Lista paginada + filtros (cualquier usuario autenticado)
 *   - `GET    /api/clientes/:id`           -> Detalle de 1 cliente (404 si no existe)
 *   - `GET    /api/clientes/:id/auditoria` -> Historial de cambios (SOLO rol 'admin')
 *   - `POST   /api/clientes`               -> Crea un cliente (201 Created)
 *   - `PUT    /api/clientes/:id`           -> Reemplaza un cliente completo (200 OK)
 *   - `PATCH  /api/clientes/:id`           -> Actualiza solo campos enviados (200 OK)
 *   - `DELETE /api/clientes/:id`           -> Elimina un cliente (SOLO rol 'admin')
 * =============================================================================
 */

const express = require('express');
const controller = require('./clientes.controller');
const {
  listClientesSchema,
  clienteIdParamSchema,
  createClienteSchema,
  replaceClienteSchema,
  updateClienteSchema,
} = require('./clientes.schema');
const validate = require('../../middlewares/validate');
const { authenticate, authorize } = require('../../middlewares/auth');

const router = express.Router();

// Todas las rutas de clientes requieren un JWT válido
router.use(authenticate);

router.get('/', validate(listClientesSchema), controller.list);
router.get('/:id', validate(clienteIdParamSchema), controller.getById);
router.get(
  '/:id/auditoria',
  authorize('admin'),
  validate(clienteIdParamSchema),
  controller.getHistory
);
router.post('/', validate(createClienteSchema), controller.create);
router.put('/:id', validate(replaceClienteSchema), controller.replace);
router.patch('/:id', validate(updateClienteSchema), controller.updatePartial);
router.delete('/:id', authorize('admin'), validate(clienteIdParamSchema), controller.remove);

module.exports = router;
