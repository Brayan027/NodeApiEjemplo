# NodeApiEjemplo — La Santa Biblia de Backend con Node.js, Express 5 y MySQL2

Este repositorio es una **referencia real de nivel producción** pensada para aprender y consultar cada pieza esencial de un backend moderno. **Todos los archivos están comentados en español** explicando no solo *qué* hace el código, sino **por qué se hace así en empresas reales**.

---

## Arquitectura del Sistema (Flujo de una Petición HTTP)

```text
Cliente (Postman / Frontend / Móvil)
  │
  ▼
[1] requestId       -> Asigna un UUID único (X-Request-Id) para rastrear logs
[2] helmet + cors   -> Cabeceras de seguridad HTTP + orígenes permitidos
[3] rateLimiter     -> Frena fuerza bruta y abuso de peticiones por IP (429)
[4] morgan          -> Log HTTP con Request ID y tiempo de respuesta
[5] express.json    -> Parsea JSON con límite de 100kb (protege la RAM)
  │
  ▼
[6] Router          -> Empareja método + URL (/api/health, /api/auth, /api/clientes)
[7] auth middleware -> authenticate (JWT -> 401) + authorize('admin') (RBAC -> 403)
[8] validate (Zod)  -> Valida body/params/query y descarta campos extra (400)
  │
  ▼
[9] Controller      -> Capa HTTP delgada: lee req.validated, responde 200/201
[10] Service        -> Lógica de negocio, reglas, bcrypt, JWT, transacciones ACID
[11] Repository     -> SOLO SQL parametrizado (?) + allowlist en ORDER BY
[12] MySQL2 Pool    -> Pool de conexiones reutilizables + withTransaction()
  │
  ▼
[13] notFound (404) -> Si ninguna ruta coincidió, devuelve 404 JSON
[14] errorHandler   -> Traduce errores (AppError, JSON roto, códigos MySQL)
                       y oculta detalles internos de 500 en producción
```

---

## Mapa del Proyecto (Qué Estudiar en Cada Carpeta)

```text
├── .env.example                          # Plantilla segura de variables de entorno
├── sql/schema.sql                        # Tablas clientes, usuarios y auditoria_clientes (FK + índices)
├── scripts/setup-db.js                   # Script idempotente para crear/actualizar tablas (`npm run db:setup`)
├── src/
│   ├── index.js                          # Arranque Fail-Fast + Graceful Shutdown (SIGINT/SIGTERM)
│   ├── app.js                            # Ensamblaje de Express separado del .listen() para testear fácil
│   ├── config/env.js                     # Validación estricta de .env al iniciar con Zod
│   ├── db/pool.js                        # Connection Pool mysql2/promise + helper withTransaction() ACID
│   ├── shared/
│   │   ├── errors/AppError.js            # Errores operacionales (400, 401, 403, 404, 409) vs bugs (500)
│   │   └── utils/
│   │       ├── response.js               # Formato uniforme de respuestas JSON (`ok`, `data`, `meta`, `requestId`)
│   │       └── asyncHandler.js           # Captura errores en handlers async sin repetir try/catch
│   ├── middlewares/
│   │   ├── requestId.js                  # Trazabilidad por petición (X-Request-Id)
│   │   ├── validate.js                   # Validador genérico Zod (compatible con Express 5)
│   │   ├── auth.js                       # Verificación JWT (`authenticate`) + Roles RBAC (`authorize`)
│   │   ├── rateLimiter.js                # Límite global (100/15m) y estricto en auth (10/15m)
│   │   ├── notFound.js                   # 404 limpio en JSON
│   │   └── errorHandler.js               # Traducción de errores MySQL + protección de stack traces
│   └── modules/
│       ├── health/health.routes.js       # GET /api/health (verifica MySQL y latencia)
│       ├── auth/                         # Registro, Login (bcrypt + anti-enumeración) y Perfil (/me)
│       └── clientes/                     # CRUD REST real, paginación, búsqueda, filtros y auditoría ACID
└── tests/
    ├── unit/clientes.service.test.js     # Pruebas unitarias en milisegundos con mocks (sin DB)
    └── integration/api.test.js           # Pruebas E2E HTTP reales con Supertest + MySQL
```

---

## Puesta en Marcha

1. **Instalar dependencias:**
   ```bash
   npm install
   ```
2. **Configurar `.env`** (usando `.env.example` como guía; recuerda que `JWT_SECRET` debe tener mínimo 32 caracteres).
3. **Crear/actualizar las tablas en MySQL (sin borrar datos existentes):**
   ```bash
   npm run db:setup
   ```
4. **Levantar el servidor en desarrollo:**
   ```bash
   npm run dev
   ```
5. **Ejecutar todas las pruebas (unitarias + integración E2E):**
   ```bash
   npm test
   ```

---

## Endpoints Disponibles

### Salud del sistema
| Método | Ruta | Auth | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Pública | Verifica que Express y MySQL estén vivos (`200` / `503`) |

### Autenticación (`/api/auth`)
| Método | Ruta | Auth | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Pública (rate-limit) | Registra usuario con contraseña hasheada (`bcrypt`) y rol fijo `user` → `201` |
| `POST` | `/api/auth/login` | Pública (rate-limit) | Valida credenciales y devuelve token JWT → `200` |
| `GET` | `/api/auth/me` | JWT (`Bearer`) | Devuelve el perfil del usuario autenticado (sin `password_hash`) → `200` |

### Clientes (`/api/clientes`)
| Método | Ruta | Auth / Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/clientes?page=1&limit=10&search=&profesion=&sortBy=id&order=asc` | JWT | Listado paginado con búsqueda, filtro y ordenamiento seguro |
| `GET` | `/api/clientes/:id` | JWT | Obtiene un cliente por ID (`404` si no existe, `400` si ID inválido) |
| `POST` | `/api/clientes` | JWT | Crea un cliente + registra auditoría en transacción ACID → `201` |
| `PUT` | `/api/clientes/:id` | JWT | Reemplaza todos los campos del cliente + auditoría ACID → `200` |
| `PATCH` | `/api/clientes/:id` | JWT | Actualiza solo los campos enviados + auditoría ACID → `200` |
| `DELETE` | `/api/clientes/:id` | JWT + **`admin`** | Elimina un cliente + guarda auditoría ACID → `200` (`403` si eres `user`) |
| `GET` | `/api/clientes/:id/auditoria` | JWT + **`admin`** | Devuelve el historial de quién creó, editó o eliminó ese cliente |

> **Nota sobre rol `admin`:** Por seguridad, nadie puede auto-registrarse como `admin` desde la API pública. Para probar las rutas exclusivas de `admin` en tu entorno local, regístrate normalmente y promueve tu usuario en MySQL:
> ```sql
> UPDATE usuarios SET rol = 'admin' WHERE email = 'tu_correo@ejemplo.com';
> ```
> Luego vuelve a hacer `POST /api/auth/login` para recibir un JWT actualizado con `rol: "admin"`.

---

## Los 12 Conceptos de Producción que Dominas al Estudiar Este Código

1. **Fail-Fast Config (`src/config/env.js`):** validar `.env` al arrancar, no a mitad de producción.
2. **Connection Pool + Sentencias Preparadas (`src/db/pool.js`):** concurrencia real y protección contra SQL Injection.
3. **Transacciones ACID (`withTransaction`):** escribir en `clientes` + `auditoria_clientes` como todo-o-nada.
4. **Arquitectura por Capas + Inyección de Dependencias:** `Routes -> Controller -> Service -> Repository`.
5. **Validación estricta con Zod (`src/middlewares/validate.js`):** contratos claros y prevención de *Mass Assignment*.
6. **REST real:** `POST` (201), `PUT` vs `PATCH`, `DELETE`, `404` cuando no existe, `409` en duplicados.
7. **Paginación, búsqueda y `ORDER BY` seguro con allowlist:** nunca `SELECT *` sin límite ni interpolación de columnas.
8. **Autenticación con `bcryptjs` + JWT (`src/modules/auth/`):** hashing con salt y protección contra enumeración de usuarios.
9. **Autorización RBAC (`authenticate` vs `authorize`):** diferencia exacta entre `401 Unauthorized` y `403 Forbidden`.
10. **Seguridad defensiva:** `helmet`, `cors`, `express-rate-limit`, límite de payload `100kb` y ocultamiento de errores `500`.
11. **Observabilidad y Ciclo de Vida:** `X-Request-Id`, `/api/health` y *Graceful Shutdown* (`SIGINT` / `SIGTERM`).
12. **Testing profesional:** pruebas unitarias sin DB (mocks) + pruebas de integración HTTP reales (Supertest).
