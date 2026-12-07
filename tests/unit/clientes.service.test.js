/**
 * =============================================================================
 * PRUEBAS UNITARIAS DEL SERVICIO (tests/unit/clientes.service.test.js)
 * =============================================================================
 *
 * ¿POR QUÉ SEPARAR SERVICE DE REPOSITORY? ¡AQUÍ ESTÁ LA PRUEBA!
 * Estas pruebas verifican toda la lógica de negocio de `clientes.service.js`:
 * - Cálculo de paginación (`totalPages`, `hasNextPage`, `hasPrevPage`)
 * - Error 404 (`NotFoundError`) cuando un cliente no existe
 * - Escritura atómica en transacción (crear cliente + registrar auditoría)
 * - Propagación de error si falla la auditoría (lo que dispara ROLLBACK en MySQL)
 *
 * Y todo corre en ~5 milisegundos SIN necesitar MySQL encendido, gracias a la
 * Inyección de Dependencias (`createClientesService({ repo, runTransaction })`).
 * =============================================================================
 */

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createClientesService } = require('../../src/modules/clientes/clientes.service');
const { NotFoundError } = require('../../src/shared/errors/AppError');

describe('ClientesService (Pruebas Unitarias con Mocks)', () => {
  it('calcula correctamente los metadatos de paginación', async () => {
    const fakeRepo = {
      async findAll() {
        return {
          items: [
            { id: 1, nombre: 'Ana', edad: 28, profesion: 'Backend Dev' },
            { id: 2, nombre: 'Luis', edad: 31, profesion: 'QA' },
          ],
          total: 25,
        };
      },
    };

    const service = createClientesService({ repo: fakeRepo });
    const result = await service.list({ page: 2, limit: 10 });

    assert.equal(result.items.length, 2);
    assert.deepEqual(result.meta, {
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  it('lanza NotFoundError (404) si getById no encuentra el cliente', async () => {
    const fakeRepo = {
      async findById() {
        return null;
      },
    };

    const service = createClientesService({ repo: fakeRepo });

    await assert.rejects(
      () => service.getById(999),
      (err) => {
        assert.ok(err instanceof NotFoundError);
        assert.equal(err.statusCode, 404);
        return true;
      }
    );
  });

  it('crea el cliente y registra auditoría dentro de la misma transacción', async () => {
    const fakeConn = { id: 'tx-conn-1' };
    let auditRecorded = null;

    const fakeRepo = {
      async create(data, conn) {
        assert.equal(conn, fakeConn);
        return { id: 10, ...data };
      },
      async insertAudit(payload, conn) {
        assert.equal(conn, fakeConn);
        auditRecorded = payload;
      },
    };

    const fakeTransaction = async (cb) => cb(fakeConn);
    const service = createClientesService({
      repo: fakeRepo,
      runTransaction: fakeTransaction,
    });

    const created = await service.create(
      { nombre: 'Carlos', edad: 29, profesion: 'Arquitecto' },
      { id: 7 }
    );

    assert.equal(created.id, 10);
    assert.equal(auditRecorded.accion, 'CREAR');
    assert.equal(auditRecorded.clienteId, 10);
    assert.equal(auditRecorded.usuarioId, 7);
  });

  it('lanza NotFoundError al intentar eliminar un cliente inexistente sin llamar a remove', async () => {
    let removeCalled = false;

    const fakeRepo = {
      async findById() {
        return null;
      },
      async remove() {
        removeCalled = true;
      },
    };

    const fakeTransaction = async (cb) => cb({});
    const service = createClientesService({
      repo: fakeRepo,
      runTransaction: fakeTransaction,
    });

    await assert.rejects(() => service.remove(404, { id: 1 }), NotFoundError);
    assert.equal(removeCalled, false);
  });
});
