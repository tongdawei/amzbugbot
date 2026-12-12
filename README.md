# AmzBugBot (MX) — CazaPrecio MX

墨西哥双平台（Amazon MX + Mercado Libre MX）比价搜券 PWA + 独立 B 端中国卖家清仓提报台 + 独立 Admin 审核后台。

详细架构、数据库设计与 API 契约见 [`docs/TECH_DESIGN.md`](docs/TECH_DESIGN.md)。

## 项目结构

- `apps/api` — Python 3.12 + FastAPI + SQLAlchemy 2.0 Async + ARQ 异步队列（本地无 Redis/Postgres 时可自动降级 SQLite + 内存缓存运行）
- `apps/web` — Next.js 15 App Router + Tailwind CSS + PWA（三套隔离 Layout：`(consumer)` 纯西语 C 端、`(seller)` 独立中文 B 端、`(admin)` 独立内部审核台 + 子域名隔离 `middleware.ts`）
- `infra/` — Docker Compose + Caddy 三子域名反向代理配置
- `docs/TECH_DESIGN.md` — 完整技术设计文档

## 方式一：零 Docker 极速本地启动（推荐体验，SQLite 开箱即用）

无需提前安装 PostgreSQL 或 Redis，30 秒即可在本机跑起来：

1. **启动后端 FastAPI（终端 1）**：
   ```bash
   cd apps/api
   uv sync --extra dev
   uv run alembic upgrade head
   uv run python -m app.scripts.seed
   API_BASE_URL=http://localhost:3000 uv run uvicorn app.main:app --reload --port 8000
   ```
   *(若未安装 `uv`，也可用 `python3 -m venv .venv && source .venv/bin/activate && pip install -e ".[dev]"`。)*

2. **启动前端 Next.js（终端 2）**：
   ```bash
   cd apps/web
   pnpm install
   pnpm dev
   ```

3. **在浏览器访问三端独立页面**（Next.js 已内置 `/api/*` 与 `/go/*` 反向代理至 8000 端口）：
   - **C 端墨西哥西语站**：`http://localhost:3000/`（首页）、`http://localhost:3000/buscar`（双平台比价）、`http://localhost:3000/verificar`（贴链接查假折）
   - **B 端中国卖家工作台**：`http://localhost:3000/seller/submit`（测试回执码：`MX-DEMO0001`）
   - **Admin 内部审核台**：`http://localhost:3000/admin`（默认开发密钥：`change-me-admin-secret`）
   - **FastAPI OpenAPI 文档**：`http://localhost:8000/docs`

## 方式二：完整 Docker Compose（PostgreSQL + Redis + ARQ Worker）

```bash
cp .env.example .env
docker compose -f infra/docker-compose.yml up -d postgres redis
cd apps/api && uv sync --extra dev && uv run alembic upgrade head && uv run python -m app.scripts.seed
uv run uvicorn app.main:app --reload --port 8000
# 另开终端运行 ARQ 异步 Worker
uv run arq app.workers.worker.WorkerSettings
```
