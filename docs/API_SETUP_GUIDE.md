# API setup guide (Node, Express, Prisma, MySQL, TypeScript)

Step-by-step guide to bootstrap a REST API in this repo with the stack you chose:

| Layer        | Choice                          |
| ------------ | ------------------------------- |
| Runtime      | Node.js (LTS)                   |
| Framework    | Express                         |
| ORM / DB     | Prisma + MySQL                  |
| Language     | TypeScript                      |
| API docs     | Swagger (OpenAPI 3)             |
| Lint / format| ESLint + Prettier               |
| Tests        | Vitest + Supertest              |
| Git hooks    | Husky (pre-commit)              |

---

## Prerequisites

Install locally:

1. **Node.js** — [nodejs.org](https://nodejs.org/) (use the current LTS).
2. **MySQL** — local install, Docker, or a hosted instance (PlanetScale, Railway, etc.).
3. **Git** (optional but recommended).

Verify:

```bash
node -v
npm -v
mysql --version
```

---

## 1. Initialize the project

From the repo root (`c:\js\kanban`):

```bash
npm init -y
```

Edit `package.json` when useful:

- `"type": "module"` if you want native ESM, **or** keep CommonJS and use `"module": "commonjs"` in `tsconfig` (this guide uses **CommonJS** for fewer Prisma/Express friction points on Windows).
- Add `"private": true` for an app (not a published package).

---

## 2. Install dependencies

Use **`dependencies`** for anything imported when the server runs (`npm start` / `node dist/server.js`). Use **`devDependencies`** for compile-time, lint/format, DB CLI, and `@types/*` only.

Production installs often omit dev deps (`npm ci --omit=dev`). If a runtime import is listed under devDependencies, the app will fail in production even though it works locally after a full `npm install`.

### Production / runtime (`dependencies`)

```bash
npm install express cors helmet dotenv
npm install @prisma/client
npm install swagger-ui-express swagger-jsdoc
```

### Development only (`devDependencies`)

```bash
npm install -D typescript tsx @types/node @types/express @types/cors
npm install -D @types/swagger-ui-express @types/swagger-jsdoc
npm install -D prisma
npm install -D eslint @eslint/js typescript-eslint eslint-config-prettier
npm install -D prettier
npm install -D vitest supertest @types/supertest
npm install -D husky
```

### Package reference

| Package | Install as | Role |
| ------- | ---------- | ---- |
| `express` | dependency | HTTP server and routing |
| `cors` | dependency | Cross-origin headers |
| `helmet` | dependency | Security-related HTTP headers |
| `dotenv` | dependency | Loaded at startup via `import 'dotenv/config'` in `env.ts` |
| `@prisma/client` | dependency | Generated DB client used on every request |
| `swagger-jsdoc` | dependency | Builds OpenAPI spec when the app boots (imported in `swagger.ts`) |
| `swagger-ui-express` | dependency | Serves `/api-docs` (imported in `app.ts`) |
| `typescript` | devDependency | Compiles TS → JS (`tsc`); not needed at runtime after build |
| `tsx` | devDependency | Runs `.ts` directly for `npm run dev` only |
| `@types/*` | devDependency | TypeScript types; stripped at compile time |
| `prisma` | devDependency | CLI for migrate/studio/generate; run in dev/CI build, not in `node dist/server.js` |
| `eslint`, `prettier`, `typescript-eslint`, etc. | devDependency | Lint and format only |
| `vitest`, `supertest`, `@types/supertest` | devDependency | Test runner and HTTP assertions; not used at runtime |
| `husky` | devDependency | Git hooks; runs lint/tests before commit locally |

**Note on Swagger:** Do not put `swagger-ui-express` or `swagger-jsdoc` in devDependencies unless you guard imports so production never loads them (e.g. only mount `/api-docs` when `NODE_ENV !== 'production'`). This guide imports both in `app.ts` / `swagger.ts`, so they belong in **dependencies**.

**Note on `dotenv`:** Keep it in `dependencies` while `env.ts` imports it. In production you can rely on host-injected env vars; `dotenv` still runs but does nothing harmful if `.env` is absent.

**Note on `prisma` vs `@prisma/client`:** The client is runtime; the CLI is dev/build. Your `build` script should run `prisma generate` before `tsc` so `@prisma/client` is up to date in CI and Docker.

---

## 3. TypeScript configuration

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "CommonJS",
    "moduleResolution": "node",
    "lib": ["ES2022"],
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

Add scripts to `package.json`:

```json
{
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "typecheck": "tsc --noEmit"
  }
}
```

---

## 4. Recommended folder structure

Create this layout early so routes, Prisma, and docs stay separated:

```
kanban/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── config/
│   │   └── env.ts
│   ├── lib/
│   │   └── prisma.ts
│   ├── middleware/
│   │   └── errorHandler.ts
│   ├── routes/
│   │   ├── index.ts
│   │   └── health.routes.ts
│   ├── controllers/
│   ├── services/
│   ├── swagger/
│   │   └── swagger.ts
│   ├── app.ts
│   └── server.ts
├── tests/
│   └── health.test.ts
├── .husky/
│   └── pre-commit
├── vitest.config.ts
├── .env
├── .env.example
├── .gitignore
├── eslint.config.js
├── .prettierrc
├── tsconfig.json
└── package.json
```

**Convention:** `routes` → HTTP; `controllers` → parse request / send response; `services` → business logic + Prisma calls.

---

## 5. Environment variables

Create `.env` (never commit secrets):

```env
NODE_ENV=development
PORT=3000

DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/kanban"
```

Create `.env.example` (commit this) with placeholders only.

Add to `.gitignore`:

```
node_modules/
dist/
.env
*.log
```

`src/config/env.ts` — validate required vars at startup:

```typescript
import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required('DATABASE_URL'),
};
```

---

## 6. Prisma + MySQL

### 6.1 Initialize Prisma

```bash
npx prisma init --datasource-provider mysql
```

This creates `prisma/schema.prisma` and adds `DATABASE_URL` to `.env`.

### 6.2 Example schema (Kanban-oriented)

Edit `prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

model Board {
  id        String   @id @default(cuid())
  title     String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  columns   Column[]
}

model Column {
  id       String @id @default(cuid())
  title    String
  order    Int
  boardId  String
  board    Board  @relation(fields: [boardId], references: [id], onDelete: Cascade)
  cards    Card[]
}

model Card {
  id          String  @id @default(cuid())
  title       String
  description String?
  order       Int
  columnId    String
  column      Column  @relation(fields: [columnId], references: [id], onDelete: Cascade)
}
```

### 6.3 Create database and run migrations

In MySQL:

```sql
CREATE DATABASE kanban CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Then:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

Useful commands:

| Command                    | When to use                          |
| -------------------------- | ------------------------------------ |
| `prisma migrate dev`       | Local schema changes                 |
| `prisma studio`            | Browse/edit data in the browser      |
| `prisma db push`           | Quick prototype without migrations   |
| `prisma generate`          | After schema changes (CI/build too)  |

### 6.4 Singleton Prisma client

`src/lib/prisma.ts`:

```typescript
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

In production, avoid creating many `PrismaClient` instances (connection pool exhaustion).

Add to `package.json`:

```json
{
  "scripts": {
    "db:migrate": "prisma migrate dev",
    "db:studio": "prisma studio",
    "db:generate": "prisma generate"
  }
}
```

---

## 7. Express application

### 7.1 `src/app.ts`

```typescript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './swagger/swagger';
import { router } from './routes';
import { errorHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json());

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.use('/api', router);

  app.use(errorHandler);

  return app;
}
```

### 7.2 `src/server.ts`

```typescript
import { createApp } from './app';
import { env } from './config/env';

const app = createApp();

app.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`);
  console.log(`Swagger UI: http://localhost:${env.port}/api-docs`);
});
```

### 7.3 Health route (smoke test)

`src/routes/health.routes.ts`:

```typescript
import { Router } from 'express';
import { prisma } from '../lib/prisma';

export const healthRouter = Router();

/**
 * @openapi
 * /api/health:
 *   get:
 *     summary: Health check
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API is up
 */
healthRouter.get('/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    next(err);
  }
});
```

`src/routes/index.ts`:

```typescript
import { Router } from 'express';
import { healthRouter } from './health.routes';

export const router = Router();
router.use(healthRouter);
```

### 7.4 Central error handler

`src/middleware/errorHandler.ts`:

```typescript
import type { ErrorRequestHandler } from 'express';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error(err);
  const status = typeof err.status === 'number' ? err.status : 500;
  res.status(status).json({
    error: err.message ?? 'Internal Server Error',
  });
};
```

---

## 8. Swagger (OpenAPI 3)

`src/swagger/swagger.ts`:

```typescript
import swaggerJSDoc from 'swagger-jsdoc';

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Kanban API',
      version: '1.0.0',
      description: 'REST API for the Kanban application',
    },
    servers: [{ url: 'http://localhost:3000', description: 'Development' }],
  },
  apis: ['./src/routes/**/*.ts', './src/controllers/**/*.ts'],
};

export const swaggerSpec = swaggerJSDoc(options);
```

**Workflow:**

1. Document endpoints with `@openapi` JSDoc blocks above route handlers (see health example).
2. Open `http://localhost:3000/api-docs` while `npm run dev` is running.
3. Keep request/response shapes in sync with TypeScript types (consider `zod` later for validation + inferred types).

**Optional:** export the spec as JSON for Postman or CI:

```typescript
// one-off script or route in dev only
import fs from 'fs';
import { swaggerSpec } from './swagger/swagger';
fs.writeFileSync('openapi.json', JSON.stringify(swaggerSpec, null, 2));
```

---

## 9. ESLint (flat config)

Create `eslint.config.js` at the project root:

```javascript
// @ts-check
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import eslintConfigPrettier from 'eslint-config-prettier';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  eslintConfigPrettier,
  {
    ignores: ['dist/', 'node_modules/', 'prisma/migrations/'],
  },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  }
);
```

If you use **CommonJS** for the whole project and ESLint complains about `import` in `eslint.config.js`, either:

- rename to `eslint.config.mjs`, or  
- use a CommonJS eslint config (`eslint.config.cjs` with `require`).

Add scripts:

```json
{
  "scripts": {
    "lint": "eslint .",
    "lint:fix": "eslint . --fix"
  }
}
```

---

## 10. Prettier

Create `.prettierrc`:

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "tabWidth": 2
}
```

Create `.prettierignore`:

```
dist
node_modules
prisma/migrations
coverage
```

Add scripts:

```json
{
  "scripts": {
    "format": "prettier --write .",
    "format:check": "prettier --check ."
  }
}
```

**Order:** run ESLint first, then Prettier (`eslint-config-prettier` disables conflicting ESLint rules).

Optional one-shot check (CI or before push):

```json
{
  "scripts": {
    "check": "npm run typecheck && npm run lint && npm run format:check && npm run test"
  }
}
```

---

## 11. Tests (Vitest + Supertest)

Test the HTTP layer with **Supertest** against `createApp()` — no real port, no `app.listen()`. Use **Vitest** as the runner (fast, native ESM/TS support, Jest-compatible API).

### 11.1 Why this pattern

| Approach | Pros |
| -------- | ---- |
| `request(createApp()).get('/api/health')` | Fast, isolated, works in pre-commit |
| Spinning up `server.ts` on a port | Slower, port conflicts, harder in CI |
| Real MySQL on every test | Faithful but slow; save for separate integration suite |

For **pre-commit**, prefer tests that **mock Prisma** so hooks do not require MySQL. Add a dedicated integration test job later if you need a real database.

### 11.2 Vitest config

Create `vitest.config.ts` at the project root:

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globals: false,
    clearMocks: true,
  },
});
```

Add scripts to `package.json`:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

- `npm test` / `npm run test` — single run (CI, Husky).
- `npm run test:watch` — re-runs on file changes during development.

### 11.3 Example: health route with mocked Prisma

`tests/health.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

vi.mock('../src/lib/prisma', () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

import { prisma } from '../src/lib/prisma';

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ '1': 1 }] as never);
  });

  it('returns 200 when the database responds', async () => {
    const app = createApp();

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
    expect(prisma.$queryRaw).toHaveBeenCalled();
  });

  it('returns 500 when the database check fails', async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValue(new Error('DB down'));
    const app = createApp();

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('error');
  });
});
```

**Important:** `createApp()` must be importable without starting the server (your `server.ts` only calls `listen`; tests import `app.ts`).

### 11.4 ESLint and tests

Ensure ESLint does not lint `dist/` only — include `tests/` in the TypeScript project Vitest uses. If ESLint reports errors in test files, add `tests/**/*.ts` to the `files` glob in `eslint.config.js` (same as `src`).

Optional: add `tests/` to `.prettierignore` only if you intentionally skip formatting tests (usually you **do** format them).

### 11.5 Integration tests (optional, later)

When you need a real DB:

1. Create a separate database, e.g. `kanban_test`, and `DATABASE_URL` in `.env.test`.
2. Run `prisma migrate deploy` (or `db push`) in CI before integration tests.
3. Put those specs in `tests/integration/**/*.test.ts` and run them with a separate script:

```json
{
  "scripts": {
    "test:integration": "vitest run tests/integration"
  }
}
```

Keep `npm test` fast for Husky; run `test:integration` in CI only.

### 11.6 Verify

```bash
npm test
```

You should see Vitest pass without MySQL running (thanks to the Prisma mock).

---

## 12. Pre-commit hooks (Husky)

Use **Husky** to run **lint** and **tests** automatically before each `git commit`, so broken code is caught before it enters history.

### 12.1 Install and initialize

From the repo root (with Git initialized: `git init` if needed):

```bash
npm install -D husky
npx husky init
```

`husky init` does two things:

1. Adds a `"prepare": "husky"` script to `package.json` (installs hooks after `npm install`).
2. Creates `.husky/pre-commit` with a sample command.

Run `npm install` once so the `prepare` script registers hooks.

### 12.2 Configure the pre-commit hook

Edit `.husky/pre-commit`:

```sh
npm run lint
npm run test
```

If any command exits with a non-zero code, the commit is **aborted**.

**What runs on each commit:**

| Step | Command | Purpose |
| ---- | ------- | ------- |
| 1 | `npm run lint` | ESLint on the codebase |
| 2 | `npm run test` | Vitest (single run) |

**Optional additions** (trade speed vs safety):

```sh
npm run typecheck
npm run format:check
```

Many teams keep pre-commit to **lint + test** only, and run `format:check` / `typecheck` in CI via `npm run check`.

### 12.3 Skip a hook (emergency only)

```bash
git commit --no-verify -m "wip: debugging"
```

Use sparingly; CI should still enforce the same rules.

### 12.4 Husky on Windows

Husky runs hook scripts via Git’s shell (Git for Windows includes `sh`). Install [Git for Windows](https://git-scm.com/download/win) and commit from a normal terminal or VS Code with Git in PATH.

### 12.5 Troubleshooting hooks

| Issue | Fix |
| ----- | --- |
| Hook never runs | Run `npm install` (triggers `prepare`), confirm `.git` exists |
| `husky: command not found` | `npm install -D husky` and `npx husky init` again |
| Tests fail in hook but pass in terminal | Hook uses a clean env; ensure tests do not depend on a running MySQL unless configured |
| Commit very slow | Drop `format:check` from the hook; mock DB in unit tests |

---

## 13. Suggested `package.json` scripts (summary)

```json
{
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "prisma generate && tsc",
    "start": "node dist/server.js",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "lint:fix": "eslint . --fix",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "check": "npm run typecheck && npm run lint && npm run format:check && npm run test",
    "test": "vitest run",
    "test:watch": "vitest",
    "prepare": "husky",
    "db:migrate": "prisma migrate dev",
    "db:studio": "prisma studio",
    "db:generate": "prisma generate"
  }
}
```

Production `start` should run `prisma generate` during build (Docker/CI), not on every cold start in serverless unless you bundle the client.

The `prepare` script is added automatically by `npx husky init`; keep it so teammates get hooks after `npm install`.

---

## 14. Development workflow (checklist)

Use this order the first time:

- [ ] `npm init -y` and install packages (sections 1–2)
- [ ] Add `tsconfig.json` and folder structure (sections 3–4)
- [ ] Configure `.env` and `DATABASE_URL` (section 5)
- [ ] `npx prisma init`, edit schema, create DB, `prisma migrate dev` (section 6)
- [ ] Implement `app.ts`, `server.ts`, health route (section 7)
- [ ] Configure Swagger and open `/api-docs` (section 8)
- [ ] Add ESLint + Prettier and run `npm run check` (sections 9–10)
- [ ] Add Vitest + Supertest and `npm test` (section 11)
- [ ] `git init`, `npx husky init`, edit `.husky/pre-commit` (section 12)
- [ ] `npm run dev` → `GET http://localhost:3000/api/health`
- [ ] Commit a file and confirm the pre-commit hook runs lint + tests

---

## 15. Next steps for a real Kanban API

After the skeleton works:

1. **Validation** — add `zod` (or `express-validator`) in controllers; return `400` with field errors.
2. **REST resources** — `GET/POST /api/boards`, nested `columns` and `cards`, PATCH for drag-and-drop `order`.
3. **Transactions** — use `prisma.$transaction` when moving cards between columns.
4. **Pagination** — `take` / `skip` or cursor-based lists for large boards.
5. **Auth** — JWT or sessions when you need multi-user boards.
6. **More tests** — cover boards/columns/cards routes; add `test:integration` with a test database in CI.
7. **Docker** — `docker-compose` with `mysql:8` and `DATABASE_URL` pointing at the service name.

---

## 16. Troubleshooting

| Issue | What to check |
| ----- | ------------- |
| `Can't reach database server` | MySQL running, host/port, user grants, firewall |
| `Environment variable not found: DATABASE_URL` | `.env` in project root; restart dev server after edits |
| Prisma client out of date | Run `npx prisma generate` after schema changes |
| ESLint / TS project errors | `tsconfig.json` `include` covers `src/`; run from repo root |
| Swagger empty | `apis` glob matches your route files; JSDoc uses `@openapi` |
| `Cannot find module 'swagger-ui-express'` (production) | Package is in `devDependencies` but imported at runtime — move it and `swagger-jsdoc` to `dependencies` |
| Port in use | Change `PORT` in `.env` or stop the other process |
| Vitest cannot find `src/` modules | Paths in tests use `../src/...`; run from repo root |
| Supertest hangs | Ensure you pass `createApp()` to `request()`, not a listening server |
| Husky hook does not run | `git init`, `npm install`, verify `.husky/pre-commit` exists and is executable |

---

## Quick reference URLs

- [Express](https://expressjs.com/)
- [Prisma docs](https://www.prisma.io/docs)
- [Prisma + MySQL](https://www.prisma.io/docs/orm/overview/databases/mysql)
- [swagger-jsdoc](https://github.com/Surnet/swagger-jsdoc)
- [TypeScript ESLint](https://typescript-eslint.io/)
- [Prettier](https://prettier.io/docs/en/install.html)
- [Vitest](https://vitest.dev/guide/)
- [Supertest](https://github.com/ladjs/supertest)
- [Husky](https://typicode.github.io/husky/)

---

*This guide is intentionally scaffolding-focused. Run the commands from the repo root and adjust names (database, API title) to match your Kanban domain.*
