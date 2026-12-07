/**
 * =============================================================================
 * PRUEBAS DE INTEGRACIÓN HTTP REALES (tests/integration/api.test.js)
 * =============================================================================
 *
 * ¿QUÉ PRUEBA ESTE ARCHIVO?
 * Levanta tu aplicación Express (`app`) en memoria con Supertest y golpea tus
 * endpoints REALES conectados a MySQL, verificando de extremo a extremo:
 * 1. Healthcheck (`/api/health`), cabeceras de Helmet y `X-Request-Id`.
 * 2. Rutas inexistentes -> 404 JSON.
 * 3. Auth: registro, validación Zod (400), bloqueo de escalada de privilegios
 *    (ignora `rol: 'admin'`), email duplicado (409), login, perfil `/me`.
 * 4. Seguridad JWT y RBAC: 401 sin token, 403 cuando un `user` intenta borrar.
 * 5. CRUD completo de `/api/clientes`: POST (201), GET paginado + búsqueda,
 *    GET /:id, PATCH parcial, PUT completo, auditoría (admin) y DELETE (admin).
 * 6. Limpieza automática (`after`): borra únicamente los registros de prueba
 *    para no ensuciar tus datos reales.
 * =============================================================================
 */

process.env.NODE_ENV = 'test';

const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const app = require('../../src/app');
const { pool, closePool } = require('../../src/db/pool');

const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
const testEmail = `test_${uniqueSuffix}@santabiblia.dev`;
const testPassword = 'Password123';

let userToken = '';
let adminToken = '';
let createdUserId = null;
let createdClienteId = null;

describe('API Backend Santa Biblia (Integración E2E)', () => {
  after(async () => {
    // Limpieza quirúrgica de los datos creados por esta prueba
    if (createdClienteId) {
      await pool.execute('DELETE FROM auditoria_clientes WHERE cliente_id = ?', [createdClienteId]);
      await pool.execute('DELETE FROM clientes WHERE id = ?', [createdClienteId]);
    }
    if (createdUserId) {
      await pool.execute('DELETE FROM usuarios WHERE id = ?', [createdUserId]);
    }
    await closePool();
  });

  it('GET /api/health responde 200 con MySQL activo, X-Request-Id y Helmet', async () => {
    const res = await request(app).get('/api/health');

    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.data.database, 'up');
    assert.ok(res.headers['x-request-id'], 'Debe incluir cabecera X-Request-Id');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  it('responde 404 en formato JSON para rutas inexistentes', async () => {
    const res = await request(app).get('/api/no-existe-esta-ruta');

    assert.equal(res.status, 404);
    assert.equal(res.body.ok, false);
    assert.equal(res.body.code, 'NOT_FOUND');
  });

  it('POST /api/auth/register rechaza contraseñas débiles con 400 y detalles por campo', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nombre: 'A',
      email: 'no-es-correo',
      password: '123',
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.ok, false);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.length >= 3);
  });

  it('POST /api/auth/register crea usuario con rol "user" ignorando "rol: admin" (anti Mass Assignment)', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nombre: 'Tester Backend',
      email: testEmail,
      password: testPassword,
      rol: 'admin', // Intento malicioso que Zod + service deben ignorar
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.data.user.rol, 'user');
    assert.equal(res.body.data.user.password_hash, undefined);
    assert.ok(res.body.data.token);

    createdUserId = res.body.data.user.id;
    userToken = res.body.data.token;
  });

  it('POST /api/auth/register devuelve 409 Conflict si el email ya existe', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nombre: 'Duplicado',
      email: testEmail,
      password: testPassword,
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'CONFLICT');
  });

  it('POST /api/auth/login devuelve 401 con contraseña incorrecta y 200 con credenciales válidas', async () => {
    const badRes = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: 'WrongPassword999',
    });
    assert.equal(badRes.status, 401);

    const okRes = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: testPassword,
    });
    assert.equal(okRes.status, 200);
    assert.ok(okRes.body.data.token);
  });

  it('GET /api/auth/me exige JWT (401 sin token, 200 con Bearer token)', async () => {
    const unauth = await request(app).get('/api/auth/me');
    assert.equal(unauth.status, 401);

    const auth = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(auth.status, 200);
    assert.equal(auth.body.data.email, testEmail);
    assert.equal(auth.body.data.password_hash, undefined);
  });

  it('CRUD completo de /api/clientes: POST, GET paginado, GET :id, PATCH, PUT, RBAC 403 y DELETE admin', async () => {
    // 1. Sin token -> 401
    const unauth = await request(app).get('/api/clientes');
    assert.equal(unauth.status, 401);

    // 2. POST crear -> 201
    const createRes = await request(app)
      .post('/api/clientes')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        nombre: `Cliente_${uniqueSuffix.slice(-6)}`,
        edad: 30,
        profesion: 'Ingeniero Backend',
      });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.edad, 30);
    createdClienteId = createRes.body.data.id;

    // 3. GET paginado + búsqueda + ordenamiento
    const listRes = await request(app)
      .get(`/api/clientes?page=1&limit=5&search=${uniqueSuffix.slice(-6)}&sortBy=nombre&order=asc`)
      .set('Authorization', `Bearer ${userToken}`);

    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.data.some((c) => c.id === createdClienteId));
    assert.equal(listRes.body.meta.page, 1);
    assert.equal(listRes.body.meta.limit, 5);

    // 4. GET /:id inválido -> 400; inexistente -> 404; existente -> 200
    const badId = await request(app)
      .get('/api/clientes/no-numero')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(badId.status, 400);

    const missing = await request(app)
      .get('/api/clientes/99999999')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(missing.status, 404);

    const oneRes = await request(app)
      .get(`/api/clientes/${createdClienteId}`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(oneRes.status, 200);
    assert.equal(oneRes.body.data.id, createdClienteId);

    // 5. PATCH parcial -> 200 (y body vacío -> 400)
    const emptyPatch = await request(app)
      .patch(`/api/clientes/${createdClienteId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({});
    assert.equal(emptyPatch.status, 400);

    const patchRes = await request(app)
      .patch(`/api/clientes/${createdClienteId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ profesion: 'Staff Backend' });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.profesion, 'Staff Backend');
    assert.equal(patchRes.body.data.edad, 30); // No borró los demás campos

    // 6. PUT reemplazo completo -> 200
    const putRes = await request(app)
      .put(`/api/clientes/${createdClienteId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        nombre: `Editado_${uniqueSuffix.slice(-6)}`,
        edad: 35,
        profesion: 'Arquitecto',
      });
    assert.equal(putRes.status, 200);
    assert.equal(putRes.body.data.edad, 35);

    // 7. RBAC: un usuario normal ('user') NO puede eliminar -> 403 Forbidden
    const forbiddenDel = await request(app)
      .delete(`/api/clientes/${createdClienteId}`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(forbiddenDel.status, 403);
    assert.equal(forbiddenDel.body.code, 'FORBIDDEN');

    // 8. Promovemos este usuario de prueba a 'admin' en DB y obtenemos nuevo JWT
    await pool.execute('UPDATE usuarios SET rol = ? WHERE id = ?', ['admin', createdUserId]);
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: testPassword,
    });
    adminToken = adminLogin.body.data.token;

    // 9. Como admin, consultamos la auditoría transaccional (debe tener CREAR + 2 ACTUALIZAR)
    const auditRes = await request(app)
      .get(`/api/clientes/${createdClienteId}/auditoria`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.body.data.length >= 3);

    // 10. Como admin, eliminamos el cliente -> 200 y luego GET devuelve 404
    const delRes = await request(app)
      .delete(`/api/clientes/${createdClienteId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(delRes.status, 200);

    const afterDel = await request(app)
      .get(`/api/clientes/${createdClienteId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(afterDel.status, 404);
  });
});
