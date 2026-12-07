/**
 * =============================================================================
 * SERVICIO DE CLIENTES - LÓGICA DE NEGOCIO (src/modules/clientes/clientes.service.js)
 * =============================================================================
 *
 * ¿POR QUÉ EXISTE ESTA CAPA ENTRE CONTROLLER Y REPOSITORY?
 * 1. Orquesta reglas de negocio:
 *    - Si un cliente no existe, lanza `NotFoundError` (404) de forma uniforme.
 *    - Calcula metadatos de paginación (`totalPages`, `hasNextPage`, etc.).
 *    - Ejecuta escrituras junto con su registro de auditoría dentro de una
 *      **transacción ACID** (`runTransaction`): si falla la auditoría, se hace
 *      ROLLBACK del cliente para mantener consistencia total.
 * 2. Es 100% testeable SIN base de datos:
 *    Observa cómo `createClientesService` recibe `{ repo, runTransaction }` por
 *    inyección de dependencias. En `tests/unit/clientes.service.test.js` verás
 *    cómo probamos toda esta lógica en milisegundos usando mocks en memoria.
 * =============================================================================
 */

const clientesRepository = require('./clientes.repository');
const { withTransaction } = require('../../db/pool');
const { NotFoundError } = require('../../shared/errors/AppError');

function createClientesService({
  repo = clientesRepository,
  runTransaction = withTransaction,
} = {}) {
  async function list(filters) {
    const { items, total } = await repo.findAll(filters);
    const totalPages = total === 0 ? 0 : Math.ceil(total / filters.limit);

    return {
      items,
      meta: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages,
        hasNextPage: filters.page < totalPages,
        hasPrevPage: filters.page > 1 && totalPages > 0,
      },
    };
  }

  async function getById(id) {
    const cliente = await repo.findById(id);
    if (!cliente) {
      throw new NotFoundError(`No existe ningún cliente con id ${id}.`);
    }
    return cliente;
  }

  async function create(data, actorUser) {
    // TRANSACCIÓN ACID: crear cliente + guardar auditoría como una unidad atómica
    return runTransaction(async (conn) => {
      const created = await repo.create(data, conn);

      await repo.insertAudit(
        {
          clienteId: created.id,
          accion: 'CREAR',
          usuarioId: actorUser.id,
          detalle: { despues: created },
        },
        conn
      );

      return created;
    });
  }

  async function update(id, data, actorUser) {
    return runTransaction(async (conn) => {
      const before = await repo.findById(id, conn);
      if (!before) {
        throw new NotFoundError(`No existe ningún cliente con id ${id}.`);
      }

      const updated = await repo.update(id, data, conn);

      await repo.insertAudit(
        {
          clienteId: id,
          accion: 'ACTUALIZAR',
          usuarioId: actorUser.id,
          detalle: { antes: before, despues: updated },
        },
        conn
      );

      return updated;
    });
  }

  async function remove(id, actorUser) {
    return runTransaction(async (conn) => {
      const before = await repo.findById(id, conn);
      if (!before) {
        throw new NotFoundError(`No existe ningún cliente con id ${id}.`);
      }

      await repo.remove(id, conn);

      // Guardamos quién eliminó el registro y qué datos tenía antes de borrarse
      await repo.insertAudit(
        {
          clienteId: id,
          accion: 'ELIMINAR',
          usuarioId: actorUser.id,
          detalle: { antes: before },
        },
        conn
      );

      return before;
    });
  }

  async function getHistory(id) {
    return repo.findAuditByClienteId(id);
  }

  return {
    list,
    getById,
    create,
    update,
    remove,
    getHistory,
  };
}

module.exports = {
  createClientesService,
  clientesService: createClientesService(),
};
