# Kanban API

REST API for a Kanban-style project management app. Each **project** is a single board with columns, tasks, tags, and per-project role-based access control (RBAC).

## Tech stack


| Layer         | Technology          |
| ------------- | ------------------- |
| Runtime       | Node.js (ESM)       |
| Framework     | Express 5           |
| Language      | TypeScript          |
| ORM / DB      | Prisma 7 + MySQL    |
| API docs      | Swagger (OpenAPI 3) |
| Tests         | Vitest + Supertest  |
| Lint / format | ESLint + Prettier   |
| Git hooks     | Husky               |


## Prerequisites

- [Node.js](https://nodejs.org/) (LTS)
- [MySQL](https://www.mysql.com/) (local, Docker, or hosted)
- [Git](https://git-scm.com/) (for hooks)

## Getting started

### 1. Clone and install

```bash
git clone https://github.com/renancalafa/kanban.git
cd kanban
npm install
```

`npm install` runs the Husky `prepare` script and registers Git hooks.

### 2. Environment

Copy the example env file and set your database credentials:

```bash
cp .env.example .env
```


| Variable       | Description                   |
| -------------- | ----------------------------- |
| `NODE_ENV`     | `development` or `production` |
| `PORT`         | HTTP port (default `3000`)    |
| `DATABASE_URL` | MySQL connection string       |


Example:

```env
DATABASE_URL="mysql://root:password@localhost:3306/kanban"
```

### 3. Database

Create the database in MySQL:

```sql
CREATE DATABASE kanban CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Apply migrations and generate the Prisma client:

```bash
npm run db:migrate
npm run db:generate
```

### 4. Run

```bash
npm run dev
```


| URL                                                                  | Description  |
| -------------------------------------------------------------------- | ------------ |
| [http://localhost:3000/api/health](http://localhost:3000/api/health) | Health check |
| [http://localhost:3000/api-docs](http://localhost:3000/api-docs)     | Swagger UI   |


Production build:

```bash
npm run build
npm start
```

## Scripts


| Script                 | Description                                   |
| ---------------------- | --------------------------------------------- |
| `npm run dev`          | Start dev server with hot reload              |
| `npm run build`        | Generate Prisma client and compile TypeScript |
| `npm start`            | Run compiled app                              |
| `npm run typecheck`    | Type-check without emitting                   |
| `npm run lint`         | Run ESLint                                    |
| `npm run lint:fix`     | Fix ESLint issues                             |
| `npm run format`       | Format with Prettier                          |
| `npm run format:check` | Check formatting                              |
| `npm test`             | Run tests once                                |
| `npm run test:watch`   | Run tests in watch mode                       |
| `npm run check`        | typecheck + lint + format + test              |
| `npm run db:migrate`   | Apply Prisma migrations (dev)                 |
| `npm run db:studio`    | Open Prisma Studio                            |
| `npm run db:generate`  | Regenerate Prisma client                      |


## Project structure

```
kanban/
├── prisma/
│   ├── schema.prisma       # Data model
│   └── migrations/         # SQL migrations
├── src/
│   ├── config/             # Environment config
│   ├── controllers/        # Request/response handlers
│   ├── lib/                # Prisma client singleton
│   ├── middleware/         # Express middleware
│   ├── routes/             # HTTP routes
│   ├── services/           # Business logic
│   ├── swagger/            # OpenAPI spec
│   ├── app.ts              # Express app factory
│   └── server.ts           # Entry point
├── tests/                  # Vitest + Supertest tests
├── docs/
│   └── API_SETUP_GUIDE.md  # Detailed setup walkthrough
└── .husky/                 # Git hooks
```

## Data model

- **User** — accounts (`email` unique)
- **Project** — one Kanban board per project (`title` unique)
- **UserProject** — project membership with a **role per project** (admin, supervisor, member)
- **Role / Permission / RolePermission** — RBAC; permissions shared across roles via junction table
- **Column** — ordered columns within a project
- **Task** — cards with position, assignee, archive flag
- **Tag / TagTask** — tags (globally unique title) linked to tasks

Authorization flow:

```
User → UserProject (role) → RolePermission → Permission
```

## API documentation

OpenAPI docs are generated from JSDoc `@openapi` comments in route files and served at `/api-docs`.

## Testing

Tests use **Supertest** against `createApp()` (no real HTTP port). Prisma is mocked in unit tests so MySQL is not required for `npm test`.

```bash
npm test
```

## Git hooks

Pre-commit runs:

```sh
npm run lint
npm run test
```

Skip in an emergency:

```bash
git commit --no-verify -m "message"
```

## Further reading

- [docs/API_SETUP_GUIDE.md](docs/API_SETUP_GUIDE.md) — full step-by-step setup guide and troubleshooting  
- [docs/BACKEND_ROADMAP.md](docs/BACKEND_ROADMAP.md) — phased plan until the API is frontend-ready