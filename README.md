# Hogar

Aplicación modular para la convivencia: cada persona tiene un espacio personal y comparte un hogar con el resto. El objetivo a largo plazo es un motor de bloques reutilizables (listas, turnos, notas, recetas) que se instancian con configuración y datos propios.

> **Estado:** esqueleto inicial (fases 0-1). Todavía no hay funcionalidades de negocio, autenticación ni bloques.

## Stack

- **Monorepo:** npm workspaces (`apps/*`, `packages/*`).
- **Web:** React 19 + Vite 8 + TypeScript.
- **API:** NestJS 12 + TypeScript (ESM).
- **Base de datos:** PostgreSQL 16 en Docker Compose.
- **ORM:** Drizzle ORM + drizzle-kit (configurado; esquema y migraciones en la fase 2).

## Estructura

```text
home/
├─ apps/
│  ├─ api/              # NestJS + Drizzle
│  └─ web/              # React + Vite
├─ packages/            # paquetes compartidos (fase 4)
├─ docker-compose.yml   # PostgreSQL de desarrollo
├─ package.json         # raíz del monorepo y scripts
├─ TODO.md              # plan y fuente de verdad del proyecto
└─ README.md
```

## Requisitos

- Node.js 24 o superior (probado con 24.20.0).
- npm 11 o superior (probado con 11.12.0).
- Git.
- Docker Desktop en ejecución, con Docker Compose (probado con Docker 29.9.3 y Compose v5.7.1).

## Puesta en marcha

1. Instala las dependencias desde la raíz:

   ```powershell
   npm install
   ```

2. Crea `apps/api/.env` con las variables de desarrollo:

   ```env
   DATABASE_URL="postgresql://hogar:hogar_dev@localhost:5432/hogar"
   PORT=3000
   ```

   Estas credenciales coinciden con las de `docker-compose.yml` y son solo para desarrollo. El archivo `.env` está ignorado por Git.

3. Levanta PostgreSQL:

   ```powershell
   npm run db:up
   ```

4. Arranca API y web a la vez:

   ```powershell
   npm run dev
   ```

### URLs

- Web: <http://localhost:5173>
- API: <http://localhost:3000/api> (de momento responde `Hello World!`; el health check llega en la fase 1)

Vite redirige `/api` a la API, así que el navegador no necesita lidiar con CORS en desarrollo.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Arranca API y web en paralelo con `concurrently`. |
| `npm run dev:api` | Arranca solo NestJS en modo watch. |
| `npm run dev:web` | Arranca solo Vite. |
| `npm run build` | Compila la API y luego la web. |
| `npm run db:up` | Levanta el contenedor de PostgreSQL. |
| `npm run db:down` | Detiene los contenedores y la red; conserva el volumen. |
| `npm run db:logs` | Sigue los logs de PostgreSQL. |

> `docker compose down -v` elimina también el volumen `hogar_pgdata` y, con él, los datos. Úsalo solo cuando quieras reiniciar la base desde cero.

## Variables de entorno

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `DATABASE_URL` | Cadena de conexión de PostgreSQL. | `postgresql://hogar:hogar_dev@localhost:5432/hogar` |
| `PORT` | Puerto de la API. | `3000` |

## Estado del proyecto

- Fase 0: Docker y repositorio listos; falta cerrar la checklist de preparación.
- Fase 1: monorepo, scaffolds, proxy y PostgreSQL declarados. Pendientes el endpoint `/api/health`, Tailwind y la verificación en un clon limpio.
- Fase 2 en adelante: esquema Drizzle, migraciones, seed y modelo de datos.

El plan completo, las decisiones técnicas y el alcance del MVP están en [`TODO.md`](./TODO.md).
