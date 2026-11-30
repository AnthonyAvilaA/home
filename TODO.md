# TODO — "Hogar": app modular para la convivencia

> **Estado:** Fase 0 (preparación) · **Actualizado:** 2026-11-29
> **Regla de oro:** una rebanada vertical por iteración (base de datos → API → UI → prueba → commit). No abras la siguiente fase hasta cumplir el criterio de "Hecho" de la actual.
> 
> Este archivo es la fuente de verdad del proyecto. Marca las casillas y anota las decisiones que cambies.

---

## 1. Visión y decisiones técnicas

Aplicación para un hogar donde cada persona tiene un espacio personal y comparte un espacio familiar. El corazón no son las pantallas, sino un **motor de bloques**: tipos reutilizables (lista, rotación, nota, receta...) que se instancian con configuración y datos propios.

### Decisiones para la v1

| Área                | Decisión                                                                                 | Motivo                                                                                                                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repositorio         | Monorepo con **npm workspaces**                                                          | Un solo `npm install`, tipos y lógica compartidos entre web, API y móvil.                                                                                                                 |
| Web                 | **React + Vite + TypeScript**                                                            | Curva suave, ecosistema enorme y arranque rápido.                                                                                                                                         |
| API                 | **NestJS + TypeScript**                                                                  | Su estructura (módulos, controladores, guards, DTOs) se parece a Django y te obliga a ordenar el código. Alternativa válida: Express o Fastify, pero tendrías que inventar la estructura. |
| Base de datos       | **PostgreSQL 16**                                                                        | Datos relacionales (usuarios, hogares, permisos) + columnas **JSONB** para el contenido flexible de cada bloque.                                                                          |
| ORM                 | **Drizzle ORM + drizzle-kit**                                                            | SQL-first, tipado y sin codegen. Prisma 8 todavía es release candidate y cambió a un modelo contract-first; Drizzle es hoy la opción estable y predecible para aprender.                  |
| Validación          | **Zod** en un paquete compartido                                                         | El mismo esquema valida en API, web y móvil.                                                                                                                                              |
| Estilos             | **Tailwind CSS**                                                                         | Rápido para un MVP y fácil de mantener consistente.                                                                                                                                       |
| Estado del servidor | **TanStack Query**                                                                       | Caché, reintentos y actualizaciones optimistas sin Redux.                                                                                                                                 |
| Móvil (después)     | **React Native + Expo**                                                                  | Comparte lógica, tipos y cliente de API; la UI se escribe aparte.                                                                                                                         |
| DevOps              | **Docker Compose** en desarrollo y producción; **Caddy** como proxy con HTTPS automático | Menos piezas que Kubernetes y suficiente para un portafolio real.                                                                                                                         |

### Lo que "dinámico" significa en este proyecto

1. Existe un **catálogo de tipos de bloque definido en código**: `list`, `rotation`, `note`, `recipe`, etc.
2. Cualquier miembro puede **crear instancias** de esos tipos en su espacio personal o en el hogar, con su propia configuración (por ejemplo, dos listas: compras y jardinería).
3. La UI usa un **registro `tipo → componente`**: la base de datos dice qué tipo es y el renderer elige la vista.
4. Cada bloque guarda su **versión de esquema** para poder migrar datos viejos sin romper la app.

**Lo que NO haremos en el MVP:** un constructor donde el usuario invente campos arbitrarios (tipo Airtable/Notion). Eso multiplica la complejidad (editor de esquemas, validación dinámica, migraciones generadas, permisos por campo). Primero demostramos que el motor funciona con un catálogo fijo; el constructor queda en el backlog.

### Qué va relacional y qué va en JSONB

| Relacional (tablas)                                          | JSONB (dentro de `blocks.data` / `blocks.config`)            |
| ------------------------------------------------------------ | ------------------------------------------------------------ |
| Usuarios, sesiones, hogares, membresías, roles, invitaciones | Ítems de una lista, ingredientes, pasos de una receta, notas |
| Bloques (tipo, título, visibilidad, autor)                   | Configuración del bloque (categorías, cadencia, orden)       |
| Enlaces entre bloques                                        | Mapeos específicos del enlace                                |
| Recordatorios y fechas                                       | Detalles de presentación                                     |

Regla práctica: si necesitas filtrar, ordenar o proteger algo con permisos, va en columna. Si es contenido que solo se lee completo, va en JSONB.

---

## 2. Alcance del MVP

**Entra:**

- Registro e inicio de sesión con correo y contraseña.
- Espacio personal automático + hogar compartido con invitaciones por código.
- Roles: dueño y miembro (el enum deja espacio para un admin futuro).
- Motor de bloques con validación y versionado.
- Tres tipos: **lista** (compras, jardinería, maquillaje), **rotación** (trastes, basura) y **nota** (mural).
- Web responsive con renderer genérico.
- Docker para desarrollo y despliegue con dominio + HTTPS.
- Pruebas de la lógica de rotación y de los permisos.

**No entra todavía (a propósito):**

- Recetas, recordatorios, app móvil, notificaciones push, tiempo real, adjuntos, OAuth, modo offline, internacionalización, constructor de tipos personalizados y pagos.

**Definición de MVP terminado:** un usuario crea su cuenta, invita a otra persona, ambos ven el mismo hogar, crean listas y turnos, una nota privada no se filtra, y todo corre en un dominio con HTTPS.

---

## 3. Arranque rápido (Windows / PowerShell)

> Verificado en este equipo: Node `v24.20.0`, npm `11.12.0` y Git `2.53.0`. **Docker no está instalado**, así que empieza por ahí.

### 3.1 Requisitos

```powershell
# Docker Desktop (requiere WSL2 y reinicio; ejecuta como administrador si hace falta)
winget install -e --id Docker.DockerDesktop

# Abre Docker Desktop una vez y espera a que diga "Running". Luego:
docker --version
docker compose version
```

Extensiones de VS Code recomendadas: ESLint, Prettier, Docker, Tailwind CSS IntelliSense y SQLTools (con el driver de PostgreSQL).

### 3.2 Crear el repositorio y la raíz

```powershell
cd C:\Users\antho\Desktop\codigos\home
git init
npm init -y
```

Reemplaza el `package.json` generado por este:

```json
{
  "name": "hogar",
  "version": "0.0.0",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "dev": "concurrently -n api,web -c blue,green \"npm run dev:api\" \"npm run dev:web\"",
    "dev:api": "npm run start:dev -w apps/api",
    "dev:web": "npm run dev -w apps/web",
    "build": "npm run build -w apps/api && npm run build -w apps/web",
    "db:up": "docker compose up -d db",
    "db:down": "docker compose down",
    "db:logs": "docker compose logs -f db"
  },
  "devDependencies": {
    "concurrently": "^9.1.2"
  }
}
```

Crea también `.gitignore`:

```gitignore
node_modules/
dist/
build/
.env
.env.*
!.env.example
*.log
.DS_Store
coverage/
```

### 3.3 Web (React + Vite)

```powershell
npx create-vite@latest apps/web --template react-ts
```

### 3.4 API (NestJS)

```powershell
npx @nestjs/cli@latest new apps/api --package-manager npm --skip-git --skip-install --strict
```

Nest usará el puerto `3000` y Vite el `5173`. En `apps/api/src/main.ts` agrega el prefijo global:

```ts
app.setGlobalPrefix('api');
app.enableCors({ origin: 'http://localhost:5173', credentials: true });
```

En `apps/web/vite.config.ts` configura el proxy para no pelear con CORS en el navegador:

```ts
server: {
  proxy: { '/api': 'http://localhost:3000' },
},
```

### 3.5 PostgreSQL con Docker

Crea `docker-compose.yml` en la raíz:

```yaml
services:
  db:
    image: postgres:16-alpine
    container_name: hogar-db
    restart: unless-stopped
    environment:
      POSTGRES_USER: hogar
      POSTGRES_PASSWORD: hogar_dev
      POSTGRES_DB: hogar
    ports:
      - "127.0.0.1:5432:5432"
    volumes:
      - hogar_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U hogar -d hogar"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  hogar_pgdata:
```

```powershell
npm install
docker compose up -d db
docker compose ps
```

> Si ya tienes un PostgreSQL local usando el puerto 5432, cambia el mapeo a `"127.0.0.1:5433:5432"` y usa `5433` en `DATABASE_URL`.

### 3.6 Base de datos y Drizzle

```powershell
npm install -w apps/api drizzle-orm pg @nestjs/config dotenv
npm install -w apps/api -D drizzle-kit @types/pg
```

En `apps/api/.env`:

```env
DATABASE_URL="postgresql://hogar:hogar_dev@localhost:5432/hogar"
PORT=3000
```

Crea `apps/api/drizzle.config.ts`:

```ts
import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
```

> Drizzle no genera un cliente: `drizzle-kit` solo crea y aplica migraciones. El esquema de la sección 5 se escribe a mano en `apps/api/src/db/schema.ts`.

### 3.7 Arrancar todo

```powershell
# Terminal 1 (raíz): base de datos
npm run db:up

# Terminal 2 (raíz): API + web
npm run dev
```

Comprueba:

- Web: <http://localhost:5173>
- API: <http://localhost:3000/api> (en fase 1 añade `/api/health`)

### 3.8 Primer commit

```powershell
git add .
git commit -m "chore: scaffold monorepo with web, api and postgres"
```

---

## 4. Roadmap por fases

> Tiempos estimados trabajando por las tardes. Si una fase se alarga, recorta alcance, no calidad.

### Fase 0 — Preparación (1-2 días)

- [ ] Instalar Docker Desktop y verificar `docker compose version`.
- [ ] Crear repositorio en GitHub (privado al inicio; lo harás público al terminar el MVP).
- [ ] Instalar extensiones de VS Code.
- [ ] Crear `README.md` mínimo: qué es, requisitos y cómo arrancar.
- [ ] Leer los conceptos de la fase: contenedores, imágenes, volúmenes y `docker compose`.

**Hecho:** `docker compose version` funciona y el repo existe en GitHub.

---

### Fase 1 — Esqueleto del monorepo (2-3 días)

- [ ] Inicializar git, `package.json` raíz y `.gitignore`.
- [ ] Scaffold de `apps/web` con Vite y de `apps/api` con Nest.
- [ ] Configurar proxy de Vite y prefijo global de Nest.
- [ ] Añadir `docker-compose.yml` con PostgreSQL y volumen persistente.
- [ ] Endpoint `GET /api/health` que responda `{ status: "ok" }`.
- [ ] Página web que consuma `/api/health` y muestre el estado.
- [ ] Instalar Tailwind: `npm install -w apps/web -D tailwindcss @tailwindcss/vite`, añadir el plugin en `vite.config.ts` y dejar `src/index.css` con `@import "tailwindcss";`.
- [ ] Scripts `dev`, `build`, `db:up` funcionando desde la raíz.

**Hecho:** en un clon limpio, `npm install` + `npm run db:up` + `npm run dev` levanta web y API.

**Conceptos:** npm workspaces, variables de entorno, proxy, ciclo de vida de un contenedor.

---

### Fase 2 — Modelo de datos y Drizzle (3-4 días)

- [ ] Definir el esquema v1 de la sección 5 en `apps/api/src/db/schema.ts`.
- [ ] Crear `DatabaseModule` y `DatabaseService` globales (un `Pool` de `pg` + `drizzle(pool, { schema })`).
- [ ] Configurar `ConfigModule.forRoot({ isGlobal: true })` en `AppModule`.
- [ ] Añadir `apps/api/.env.example` con `DATABASE_URL` y `PORT` (sin secretos reales).
- [ ] Generar la primera migración: `npm run db:generate -w apps/api` y aplicarla con `npm run db:migrate -w apps/api`.
- [ ] Añadir scripts `db:generate`, `db:migrate`, `db:studio` y `db:seed` a `apps/api/package.json`.
- [ ] Instalar `tsx` (`npm install -w apps/api -D tsx`) para ejecutar el seed.
- [ ] Cambiar `/api/health` para ejecutar `SELECT 1` con `sql` de Drizzle.
- [ ] Seed idempotente con `onConflictDoUpdate` y IDs fijos: 2 usuarios, 1 hogar, 1 lista y 1 rotación.
- [ ] Abrir `npm run db:studio -w apps/api` y verificar las tablas.

Scripts esperados en `apps/api/package.json`:

```json
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate",
"db:studio": "drizzle-kit studio",
"db:seed": "tsx src/db/seed.ts"
```

**Hecho:** borrar el volumen, aplicar migraciones y correr el seed deja datos usables; el health check confirma la conexión.

**Conceptos:** relaciones, claves foráneas, índices, migraciones SQL, `upsert`.

---

### Fase 3 — Autenticación y espacios (1 semana)

- [ ] Registro con correo, nombre y contraseña. Hash con **argon2id** (o bcrypt si argon2 da problemas en Windows).
- [ ] Login que devuelva un access token JWT corto (15 min).
- [ ] Refresh token en cookie `httpOnly`, `Secure` y `SameSite=Lax` (nunca en `localStorage`).
- [ ] `GET /api/me` y guard de autenticación.
- [ ] Al registrarse, crear automáticamente un workspace `PERSONAL` con rol `OWNER`.
- [ ] Crear hogar `SHARED`, generar código de invitación de un solo uso y aceptarlo.
- [ ] Guard de membresía: toda ruta de workspace verifica que el usuario pertenece a él.
- [ ] Pruebas e2e: un usuario **no** puede leer el espacio personal de otro (responde 404, no 403, para no filtrar existencia).
- [ ] Rate limit básico en login y registro.

**Hecho:** dos cuentas comparten un hogar; una tercera no ve nada; los tests lo demuestran.

**Conceptos:** hash de contraseñas, JWT, cookies, guards, autorización vs. autenticación.

---

### Fase 4 — Motor de bloques + Lista (1-1.5 semanas)

- [ ] Crear `packages/blocks` con Zod, tipos y el registro de tipos.
  - Compílalo con **tsup** a `dist` (`--format cjs,esm --dts`); la API con tsc no consume bien fuentes TS fuera de su `rootDir`. Scripts `build` y `dev` en watch.
  - Añade `"@hogar/blocks": "*"` a `apps/api` y `apps/web`, y ejecuta `npm install` en la raíz para que npm cree los enlaces.
  - Configura en el `package.json` de `packages/blocks` los campos `main`, `module`, `types` y `exports` apuntando a `dist`, y compílalo una vez antes de arrancar la API.
  - Actualiza los scripts de la raíz: `build` debe compilar `packages/blocks` y `dev` debe ponerlo en watch.
- [ ] Implementar el tipo `list` (esquema en la sección 6).
- [ ] CRUD de bloques: `GET/POST /api/workspaces/:id/blocks`, `PATCH/DELETE /api/blocks/:id`.
- [ ] Validar `config` y `data` con el esquema Zod al escribir; guardar `schemaVersion`.
- [ ] Filtrar por membresía y visibilidad en **todas** las consultas.
- [ ] UI: página del hogar, cuadrícula de bloques y `BlockRenderer` con fallback "tipo no soportado".
- [ ] Vista de lista: agregar, marcar, editar y borrar ítems con actualización optimista (TanStack Query).
- [ ] Pruebas del esquema y de una ruta CRUD.

**Hecho:** se crean dos listas del mismo tipo (compras y jardinería) con datos aislados; un payload inválido se rechaza con 400.

**Conceptos:** JSONB, validación compartida, renderer dirigido por datos, actualizaciones optimistas.

---

### Fase 5 — Rotación de turnos (1 semana)

- [ ] Definir el tipo `rotation`: participantes (ids de membresía), cadencia (`DAILY`/`WEEKLY`), fecha de inicio, orden y excepciones.
- [ ] Implementar `getAssignee(rotation, date)` como **función pura** en `packages/blocks`, con pruebas para 30 días y excepciones.
- [ ] Guardar fechas como `YYYY-MM-DD` y usar la zona horaria del workspace; no mezcles `Date` con horas si no hace falta.
- [ ] API: crear/editar rotación, marcar turno completado y registrar un cambio (swap).
- [ ] UI: tarjeta "hoy le toca a...", calendario mensual y botón de completado.
- [ ] Reutilizar el mismo tipo para trastes y basura (solo cambia la configuración).

**Hecho:** las pruebas de la rotación pasan; dos rotaciones distintas conviven en el hogar.

**Conceptos:** lógica de dominio pura, zonas horarias, generación determinista, tests unitarios.

---

### Fase 6 — Mural de notas (3-5 días)

- [ ] Tipo `note`: contenido Markdown, fijada y visibilidad `PRIVATE`/`SHARED`.
- [ ] UI de mural con tarjetas y editor simple.
- [ ] Aplicar visibilidad en el servicio: una nota privada solo la ve su autor, incluso llamando la API directamente.
- [ ] Prueba de autorización para ese caso.

**Hecho:** la nota privada de un miembro no aparece ni se puede obtener por API desde otra cuenta.

**Conceptos:** autorización a nivel de recurso, Markdown seguro (sanitizar HTML).

---

### Fase 7 — Calidad, seguridad y CI (3-5 días)

- [ ] ESLint + Prettier consistentes en todo el monorepo.
- [ ] `helmet`, CORS con lista blanca, límite de payload y rate limiting global.
- [ ] Validación de todos los DTOs con `class-validator` o Zod.
- [ ] Logs estructurados (pino) con id de petición.
- [ ] Tests: unitarios de bloques, e2e del flujo feliz y de permisos.
- [ ] GitHub Actions: instalar, levantar Postgres de servicio, aplicar migraciones con `drizzle-kit migrate`, lint, typecheck, test y build.
- [ ] Backup manual documentado: `pg_dump` y restauración probada.

**Hecho:** CI en verde y un clon limpio pasa todas las comprobaciones.

---

### Fase 8 — Despliegue web (3-5 días)

- [ ] VPS pequeño (Hetzner, DigitalOcean, etc.) con Ubuntu, usuario no root, SSH por llave y firewall (solo 22, 80, 443).
- [ ] Dominio y DNS apuntando al VPS (`app.tudominio.com`).
- [ ] `Dockerfile` multi-stage para API y build estático de web.
- [ ] `compose.prod.yml`: API, Postgres con volumen, Caddy con HTTPS automático.
- [ ] Secretos por variables de entorno, nunca en el repo; Postgres **sin** puerto público.
- [ ] Migraciones al desplegar (job de release con `drizzle-kit migrate`, no en la imagen final sin devDependencies).
- [ ] Backup diario con `pg_dump` y una restauración de prueba.
- [ ] Documentar el despliegue en `README.md`.

**Hecho:** `https://app.tudominio.com` funciona, redirige HTTP a HTTPS, la base no es accesible desde fuera y probaste restaurar un backup. **Aquí termina el MVP.**

**Conceptos:** imágenes multi-stage, reverse proxy, certificados, secretos, backups.

---

### Fase 9 — Recetas y enlace con la lista (1 semana)

- [ ] Tipo `recipe`: ingredientes (`id`, nombre, cantidad, unidad), pasos y notas.
- [ ] Crear enlaces `BlockLink` Receta → Lista (relación `SHOPPING_LIST`).
- [ ] Acción "agregar ingredientes faltantes a la lista": crea solo los que no existen y guarda `sourceRef` para evitar duplicados.
- [ ] UI: detalle de receta, selector de lista destino y confirmación con el número de ítems agregados.
- [ ] Prueba de idempotencia: ejecutar la acción dos veces no duplica.

**Hecho:** una receta agrega sus ingredientes a la lista compartida sin duplicar y sin perder los ítems manuales.

**Conceptos:** tablas de enlace, idempotencia, referencias entre agregados.

---

### Fase 10 — Recordatorios y vista "Hoy" (1 semana)

- [ ] Tipo `reminder`: título, hora, días de la semana o fecha única, personas asignadas.
- [ ] Vista "Hoy" que calcula lo que toca sin necesidad de un job.
- [ ] Mostrar turnos, recordatorios y notas fijadas del hogar.
- [ ] (Después) correo o push con un job programado; no metas Redis/BullMQ hasta que haga falta.

**Hecho:** la vista "Hoy" muestra los recordatorios correctos para la fecha y zona horaria.

**Conceptos:** reglas de recurrencia, fechas locales, consultas por rango.

---

### Fase 11 — App móvil (2-3 semanas)

- [ ] Scaffold de `apps/mobile` con Expo + TypeScript.
- [ ] Paquete `packages/api-client` con tipos y funciones compartidas.
- [ ] Login con almacenamiento seguro (`expo-secure-store`).
- [ ] Pantallas: hogar, lista, rotación y notas.
- [ ] Reutilizar `packages/blocks` para validar y renderizar; la UI móvil se escribe aparte.
- [ ] Configurar Metro para el monorepo (watchFolders y resolución de workspaces).
- [ ] Build interno con EAS y prueba en un teléfono real.

**Hecho:** la misma cuenta ve los mismos datos en web y móvil; los cambios aparecen al refrescar.

**Aviso:** "una sola base de código" aplica a lógica y tipos, no a la UI. Compartir pantallas entre web y móvil suele salir más caro que escribirlas dos veces.

---

### Fase 12 — Versión 2 (backlog, no ahora)

- [ ] Tiempo real con SSE (más simple que WebSockets) y `LISTEN/NOTIFY` de Postgres.
- [ ] Push notifications y job runner (BullMQ + Redis) solo cuando existan recordatorios reales.
- [ ] Constructor de tipos de bloque personalizados.
- [ ] Adjuntos con S3/MinIO.
- [ ] OAuth con Google, PWA/offline, exportación de datos, auditoría.
- [ ] Calendario compartido, gastos del hogar, comidas de la semana, perfiles con contactos.

---

## 5. Modelo de datos v1 (borrador)

```ts
// apps/api/src/db/schema.ts
import { randomUUID } from "node:crypto";
import {
  pgEnum,
  pgTable,
  text,
  timestamp,
  integer,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const workspaceTypeEnum = pgEnum("workspace_type", ["PERSONAL", "SHARED"]);
export const roleEnum = pgEnum("member_role", ["OWNER", "ADMIN", "MEMBER"]);
export const visibilityEnum = pgEnum("block_visibility", ["PRIVATE", "SHARED"]);

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => randomUUID());

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workspaces = pgTable("workspaces", {
  id: id(),
  name: text("name").notNull(),
  type: workspaceTypeEnum("type").notNull(),
  timezone: text("timezone").notNull().default("UTC"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull().default("MEMBER"),
  },
  (t) => [
    uniqueIndex("memberships_user_workspace_uq").on(t.userId, t.workspaceId),
    index("memberships_workspace_idx").on(t.workspaceId),
  ],
);

export const invites = pgTable(
  "invites",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(),
    role: roleEnum("role").notNull().default("MEMBER"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (t) => [index("invites_workspace_idx").on(t.workspaceId)],
);

export const blocks = pgTable(
  "blocks",
  {
    id: id(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    schemaVersion: integer("schema_version").notNull().default(1),
    title: text("title").notNull(),
    config: jsonb("config").notNull(),
    data: jsonb("data").notNull(),
    visibility: visibilityEnum("visibility").notNull().default("SHARED"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdById: text("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("blocks_workspace_type_idx").on(t.workspaceId, t.type)],
);

export const blockLinks = pgTable(
  "block_links",
  {
    id: id(),
    sourceBlockId: text("source_block_id")
      .notNull()
      .references(() => blocks.id, { onDelete: "cascade" }),
    targetBlockId: text("target_block_id")
      .notNull()
      .references(() => blocks.id, { onDelete: "cascade" }),
    relation: text("relation").notNull(),
    config: jsonb("config").notNull(),
  },
  (t) => [
    uniqueIndex("block_links_uq").on(t.sourceBlockId, t.targetBlockId, t.relation),
  ],
);
```

Notas:

- No crees una tabla `block_types` en la v1: el catálogo vive en código y se versiona con el deploy.
- `visibility = PRIVATE` dentro de un hogar compartido permite notas personales sin crear otro workspace.
- Toda consulta de bloques debe empezar por verificar membresía; la UI no es un mecanismo de seguridad.
- Drizzle entrega las columnas `jsonb` como `unknown`: valida con Zod antes de usarlas y tipa al escribir.
- Drizzle no sincroniza relaciones automáticamente; usa `join` en SQL normal o su API de `relations` si la necesitas.
- Antes de crear un `BlockLink`, valida que origen y destino pertenezcan al mismo workspace.
- El tipo `PERSONAL` se refuerza en el servicio: no admite invitaciones ni otros miembros.

---

## 6. Contrato de un bloque (ejemplo real)

```ts
// packages/blocks/src/types/list.ts
import { z } from "zod";

export const listItemSchema = z.object({
  id: z.string(),
  text: z.string().min(1).max(120),
  qty: z.number().positive().optional(),
  unit: z.string().max(20).optional(),
  checked: z.boolean().default(false),
  category: z.string().max(40).optional(),
  // Evita duplicados cuando la receta vuelve a agregar ingredientes.
  sourceRef: z
    .object({ blockId: z.string(), itemId: z.string() })
    .optional(),
});

export const listBlockSchema = z.object({
  config: z.object({
    categories: z.array(z.string()).default([]),
    allowCustomItems: z.boolean().default(true),
  }),
  data: z.object({
    items: z.array(listItemSchema).default([]),
  }),
});

export type ListBlock = z.infer<typeof listBlockSchema>;
```

```ts
// packages/blocks/src/registry.ts
import { listBlockSchema } from "./types/list";
import { rotationBlockSchema } from "./types/rotation";
import { noteBlockSchema } from "./types/note";
import { recipeBlockSchema } from "./types/recipe";

export const blockRegistry = {
  list: { version: 1, schema: listBlockSchema },
  rotation: { version: 1, schema: rotationBlockSchema },
  note: { version: 1, schema: noteBlockSchema },
  recipe: { version: 1, schema: recipeBlockSchema },
} as const;
```

```tsx
// apps/web/src/blocks/BlockRenderer.tsx
const renderers: Record<string, React.ComponentType<BlockViewProps>> = {
  list: ListBlockView,
  rotation: RotationBlockView,
  note: NoteBlockView,
  recipe: RecipeBlockView,
};

export function BlockRenderer({ block }: { block: BlockDto }) {
  const View = renderers[block.type];
  if (!View) return <UnsupportedBlock block={block} />;
  return <View block={block} />;
}
```

La rotación debe ser una función pura y probada, no lógica enterrada en un componente:

```ts
export function getAssignee(rotation: RotationBlock, date: string): string | null;
```

Así la web, el móvil y el backend calculan lo mismo.

---

## 7. Estructura objetivo del repositorio

```text
home/
├─ apps/
│  ├─ api/                 # NestJS + Drizzle
│  ├─ web/                 # React + Vite
│  └─ mobile/              # Expo (fase 11)
├─ packages/
│  ├─ blocks/              # Zod + lógica pura + registro de tipos
│  └─ api-client/          # Cliente tipado compartido (fase 11)
├─ infra/
│  ├─ Caddyfile
│  └─ compose.prod.yml
├─ docs/
│  └─ adr/                 # Decisiones de arquitectura
├─ docker-compose.yml      # Desarrollo (solo Postgres)
├─ TODO.md
├─ README.md
└─ package.json
```

---

## 8. Reglas para no desviarte

1. **Una rebanada vertical a la vez.** No empieces la UI de turnos si la API de listas no está probada.
2. **Nada de constructor de tipos en la v1.** Catálogo fijo, instancias dinámicas.
3. **Nada de microservicios, Kubernetes ni Redis** hasta que un requisito real lo pida.
4. **Postgres primero.** JSONB para contenido; columnas para todo lo que se consulta o protege.
5. **La autorización vive en el backend.** La UI solo oculta lo que el servidor ya niega.
6. **Fechas:** guarda `YYYY-MM-DD` para días completos y timestamps UTC para eventos. Convierte en los bordes.
7. **Migra el JSON con `schemaVersion`.** Cuando cambie un tipo, escribe la función de migración y pruébala.
8. **Commits pequeños** con Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`).
9. **Actualiza este TODO** al cerrar cada tarea. Si una decisión cambia, anótala aquí.
10. **Despliega temprano.** No esperes al final para descubrir que el build de producción falla.

### Riesgos conocidos

| Riesgo                                       | Mitigación                                                            |
| -------------------------------------------- | --------------------------------------------------------------------- |
| El alcance crece sin control                 | El MVP está cerrado en la sección 2; todo lo demás va al backlog.     |
| Docker en Windows vuelve lento el hot reload | En desarrollo solo Postgres corre en Docker; API y web en el host.    |
| La app móvil se atrasa respecto a la web     | Fallback de "bloque no soportado" y contrato versionado.              |
| Pérdida de datos                             | Volumen de Postgres + backups automáticos + restauración probada.     |
| Fuga de datos privados                       | Pruebas e2e de permisos en cada fase que toque bloques.               |
| Paquete compartido no compila en Nest        | Compilar `packages/blocks` con tsup y consumir `dist`, no fuentes TS. |

---

## 9. Backlog de ideas (para después)

- Lista de compras con categorías, cantidades y "ya lo compré".
- Listas reutilizables para jardinería, maquillaje, ferretería, mascotas.
- Recetas con ingredientes, pasos, notas y enlace a la lista de compras.
- Turnos rotativos: trastes, basura, limpieza, baños.
- Calendario compartido y horarios de cada integrante.
- Mural de notas y tablón de anuncios.
- Perfiles de integrantes con correo, teléfono y contactos de emergencia.
- Blog personal de notas.
- Recordatorios diarios, semanales o de fecha única.
- Planificador de comidas semanal.
- Gastos compartidos del hogar.
- Inventario de despensa.
- Mantenimiento de la casa (filtros, servicios).
- Mascotas y veterinario.
- Fotos y recuerdos del hogar.

---

## 10. Checklist de portafolio (al terminar el MVP)

- [ ] `README.md` con problema, capturas, arquitectura (diagrama Mermaid), cómo correr y decisiones.
- [ ] 3 ADRs cortos: Postgres + JSONB, monorepo, motor de bloques.
- [ ] Demo desplegada con datos de ejemplo y cuenta de demostración.
- [ ] CI en verde y badge en el README.
- [ ] Video de 2 minutos mostrando el flujo completo.
- [ ] Sección "qué aprendí" y "qué haría distinto".
- [ ] Repositorio público con licencia y sin secretos.

---

## 11. Recursos oficiales

- NestJS: <https://docs.nestjs.com>
- Drizzle ORM: <https://orm.drizzle.team/docs/overview>
- React: <https://react.dev>
- TanStack Query: <https://tanstack.com/query/latest>
- Vite: <https://vite.dev/guide>
- Tailwind: <https://tailwindcss.com/docs>
- Docker Compose: <https://docs.docker.com/compose>
- Caddy: <https://caddyserver.com/docs>
- Expo: <https://docs.expo.dev>

---

## 12. Próximos 7 días

1. **Día 1:** instalar Docker, crear repo y scaffold de web + API.
2. **Día 2:** Postgres en compose, Tailwind, health check y primer commit.
3. **Día 3:** esquema Drizzle, migración y seed.
4. **Día 4:** registro y login con hash + JWT.
5. **Día 5:** `/api/me`, workspace personal automático y guard de autenticación.
6. **Día 6:** hogar compartido, código de invitación y guard de membresía.
7. **Día 7:** pruebas de permisos, README y revisión de la fase 3.

Al cerrar el día 7 tendrás la base sobre la que se construyen todos los bloques. A partir de ahí, cada tipo nuevo es una iteración corta.
