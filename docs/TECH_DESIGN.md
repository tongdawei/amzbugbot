# AmzBugBot (MX) — 技术设计文档

> **目标市场**：墨西哥（Amazon MX + Mercado Libre MX）  
> **核心定位**：C 端双平台比价与领券 PWA + B 端卖家隐藏折扣码清库存平台  
> **技术栈**：Next.js (App Router, TypeScript, Tailwind CSS, PWA) + Python 3.12 (FastAPI + SQLAlchemy 2.0 Async + ARQ) + PostgreSQL 16 + Redis 7

---

## 1. 业务目标与 MVP 范围

### 1.1 双边核心闭环
- **C 端墨西哥买家（西班牙语 / MXN 比索）**：
  1. **全品类搜索比价兜底**：搜索任意商品，展示 Amazon MX 与 Mercado Libre MX 报价与折后价，没有 B 端私密券时自动展示平台全站公开券 / 银行活动（BBVA、Banamex、Mercado Pago、MSI 无息分期）。
  2. **B 端清仓专属券高亮**：在搜索页顶部与首页精选流展示高折扣、经历史价验证的真实清仓码（优先冷启动「3C 数码配件 + 智能家居/小家电」）。
  3. **贴链接查历史价防伪 + 平替推荐**：粘贴 Amazon/美客多商品链接，给出防假折判定（历史低价 / 真划算 / 疑似先涨后降）、另一平台比价及同品类清仓平替。
  4. **社群裂变导流**：移动端 PWA 零下载门槛，配合 WhatsApp 免费频道 + Facebook 群引流，所有出站跳转统一走 `/go/{short_code}` 挂联盟 Tag。
- **B 端跨境卖家（中文自助提报）**：
  1. 免注册快速提交商品链接、折扣码/社媒促销页链接、标称折扣、有效期与联系微信，获取唯一 `lookup_token` 回执码随时查看审核进度与出站点击统计。
  2. 冷启动期免费入驻（设硬审核门槛：折扣 ≥ 35%、评分 ≥ 4.0、非先涨后降），起量后支持预付费置顶（`is_sponsored` + `boost_weight`）。
- **管理员（1–2 人极简高效运营）**：
  1. Worker 自动拉取商品数据、调 Keepa 核验历史价、调 LLM 生成地道墨西哥西语文案及 WhatsApp / Facebook（防限流版）群推草稿。
  2. 后台 10 秒审核：一键通过/驳回、调整权重、一键复制群推文案，以及查看高频无清仓码搜索词报表（`search_gaps`）指导招商。

---

## 2. 系统总体架构

```mermaid
flowchart TD
    User["C 端墨西哥用户 (PWA / SEO / WA频道 / FB群)"] --> CF["Cloudflare (CDN + WAF + Turnstile)"]
    Seller["B 端中国卖家 (中文提报页)"] --> CF
    Admin["管理员 (审核与群推助手)"] --> CF

    CF --> Caddy["Caddy 反向代理 (自动 HTTPS)"]
    Caddy --> Web["Next.js App Router (SSR/ISR + PWA)"]
    Caddy --> API["FastAPI (Python 3.12 Async)"]

    Web --> API
    API --> Redis["Redis 7 (搜索缓存 / Keepa 令牌桶 / LwA Token / ARQ 队列)"]
    API --> PG["PostgreSQL 16 (商品 / 历史价 / 券 / 埋点 / 西语全文索引)"]

    Redis --> Worker["ARQ Async Worker (Python 3.12)"]
    Worker --> PG

    Worker --> Keepa["Keepa API (domain=11, MX 历史价)"]
    Worker --> Amz["Amazon Creators API (满 10 单切换, LwA OAuth)"]
    Worker --> ML["Mercado Libre API / 第三方回退 (site=MLM)"]
    Worker --> LLM["OpenAI-Compatible LLM (墨西哥西语文案生成)"]
```

### 为什么这么选型？
1. **Next.js SSR/ISR + PWA**：比价与优惠券站天然依赖 Google 西语长尾 SEO，SSR/ISR 确保每个单品和搜索分类页直接被索引；PWA 解决墨西哥中低端安卓机不愿下新 App 的痛点。
2. **FastAPI + ARQ**：纯异步 Python 生态，天然适合高并发外部 API 聚合、数据清洗和 LLM 工作流；ARQ 比 Celery 轻量得多，单机内存占用极低。
3. **PostgreSQL 内置西语全文搜索（`spanish` + `unaccent` + `pg_trgm`）**：MVP 阶段无需额外维护 Elasticsearch / Meilisearch。

---

## 3. Monorepo 目录结构

```text
amzbugbot/
├── apps/
│   ├── api/                    # Python 3.12 + FastAPI + ARQ Worker
│   │   ├── app/
│   │   │   ├── main.py         # FastAPI 应用入口
│   │   │   ├── core/           # 配置、Async DB、Redis、安全校验
│   │   │   ├── models/         # SQLAlchemy 2.0 模型 (6 张核心表)
│   │   │   ├── schemas/        # Pydantic v2 DTO
│   │   │   ├── providers/      # 可插拔数据源适配器 (Keepa/Creators/ML/LLM)
│   │   │   ├── services/       # URL 解析、防假折、混排评分、联盟短链
│   │   │   ├── api/v1/         # C 端 / B 端 / Admin / Go 跳转路由
│   │   │   └── workers/        # ARQ 异步队列与定时巡检任务
│   │   ├── alembic/            # 数据库迁移
│   │   └── tests/              # pytest 单元测试与 API 集成测试
│   └── web/                    # Next.js 15 App Router (TypeScript + Tailwind)
│       └── src/app/
│           ├── page.tsx        # C 端西语首页精选清仓流
│           ├── buscar/         # 全品类双平台比价搜索 + 公开券兜底
│           ├── oferta/[slug]/  # 单品领码落地页 + 历史价 + 平替
│           ├── verificar/      # 贴链接查历史价防伪工具
│           ├── seller/submit/  # B 端中文提报 & 回执码进度查询
│           └── admin/          # 管理员审核、权重调节、一键复制推文 & 搜索缺口
├── infra/
│   ├── docker-compose.yml      # 一键编排 Postgres + Redis + API + Worker + Web + Caddy
│   └── Caddyfile               # 自动 HTTPS 与路径路由
└── docs/
    └── TECH_DESIGN.md
```

---

## 4. 数据库 Schema 设计（PostgreSQL 16）

所有核心表预留 `country_code`（默认 `'MX'`）与 `currency`（默认 `'MXN'`），后续复制到西班牙、哥伦比亚或智利无需改表结构。

### 4.1 `products`（双平台统一商品表）
- 唯一约束：`(platform, external_id)`，其中 `platform ∈ ('amazon_mx', 'mercadolibre_mx')`，`external_id` 为 ASIN 或 `MLM...`。
- 关键字段：`gtin_ean`（标品跨平台对齐键）、`title_raw`、`title_es`、`brand`、`category_slug`、`current_price_mxn`、`list_price_mxn`、`avg_30d_price_mxn`、`lowest_90d_price_mxn`、`rating`、`review_count`、`is_local_warehouse`（Prime / Full）、`msi_months`（无息分期月数）、`price_updated_at`（Amazon 联盟合规时间戳）。

### 4.2 `price_snapshots`（历史价格时序表）
- 字段：`product_id`、`price_mxn`、`source`（`keepa` / `creators_api` / `ml_api` / `fallback`）、`recorded_at`。
- 索引：`(product_id, recorded_at DESC)`。

### 4.3 `sellers`（B 端卖家表）
- 字段：`company_or_store_name`、`wechat_id`、`email`、`platform_focus`、`trust_tier`（`new` / `verified` / `vip`）。

### 4.4 `coupons`（优惠券 & 清仓码表）
- `source_type`：`seller_clearance`（B 端隐藏清仓码）/ `platform_public`（全站公开券）/ `bank_promo`（银行卡满减活动）。
- 核心字段：`slug`、`short_code`（`/go/{short_code}`）、`lookup_token`（B 端免注册查进度回执码）、`promo_code`、`promo_url`、`stackable_clip_coupon_pct`、`discount_type`（`percent` / `fixed_mxn`）、`discount_value`、`final_price_mxn`、`real_discount_pct`、`price_verdict`（`historical_low` / `good_deal` / `normal` / `inflated_warning`）。
- AI 生成产物：`ai_title_es`、`ai_bullets_es`（JSON）、`social_post_wa`（WhatsApp 频道推文）、`social_post_fb`（FB 正文 + 评论区首评链接防限流版）。
- 商业化与运营字段：`status`（`pending_verify` / `pending_review` / `active` / `expired` / `rejected`）、`is_sponsored`、`boost_weight`、`valid_clicks`、`copy_code_count`、`reported_invalid_count`、`starts_at`、`expires_at`、`last_verified_at`。

### 4.5 `outbound_clicks`（归因与反馈埋点表）
- 字段：`coupon_id`、`product_id`、`event_type`（`click_out` / `copy_code` / `report_invalid` / `report_valid`）、`referrer_channel`、`ip_hash`（加盐 SHA-256 脱敏）、`user_agent_hash`、`created_at`。

### 4.6 `search_gaps`（搜索缺口统计表）
- 字段：`normalized_query`（主键）、`search_count`、`zero_clearance_count`、`last_searched_at`。用于量化发现 C 端高频搜索但缺少 B 端清仓码的关键词，直接用于招商。

---

## 5. 核心算法与业务逻辑

### 5.1 价格防伪判定（Anti-Fake-Discount）
根据商品 `current_price_mxn`、`final_price_mxn`、`avg_30d_price_mxn`、`lowest_90d_price_mxn`：
1. 若 `avg_30d_price_mxn` 存在且 `current_price_mxn > avg_30d_price_mxn * 1.15` → 标记 `inflated_warning`（疑似先涨后降）。
2. 否则若 `lowest_90d_price_mxn` 存在且 `final_price_mxn <= lowest_90d_price_mxn * 1.03` → `historical_low`（历史低价）。
3. 否则若 `avg_30d_price_mxn` 存在且 `final_price_mxn <= avg_30d_price_mxn * 0.85` → `good_deal`（真划算）。
4. 其他情况 → `normal`。

真实折扣率统一基于 30 天均价（无均价时退回原价）：
$$\text{RealDiscountPct} = \max\left(0,\; \frac{\text{BasePrice} - \text{FinalPrice}}{\text{BasePrice}} \times 100\right)$$

### 5.2 混排打分与防垃圾站护栏
- 仅 `status = 'active'` 且 `rating >= 4.0`（或无评分新品且管理员手动豁免）且 `price_verdict != 'inflated_warning'` 的清仓券可进入搜索顶部「Ofertas con Cupón Exclusivo（最多 3 条）」。
- 排序得分：
$$\text{Score} = 0.45 \times \text{RealDiscountPct} + 0.25 \times (\text{Rating} \times 20) + 0.15 \times \text{FreshnessScore} + \text{BoostWeight}$$
- 下方为 Amazon MX + 美客多双平台常规比价结果，以及当前有效的 `platform_public` / `bank_promo` 公开券兜底。

### 5.3 URL 解析器与短链归因
- 解析 `amazon.com.mx/dp/B0...`、`amazon.com.mx/gp/product/B0...`、`amzn.to/...`（支持跟踪 302 展开）、`mercadolibre.com.mx/.../MLM-...`、`articulo.mercadolibre.com.mx/MLM-...`。
- `/go/{short_code}`：记录 `outbound_clicks`（10 分钟内同 IP + 同券去重更新 `valid_clicks`），动态拼接最新的 Amazon MX Associate Tag (`?tag=...`) 或 Mercado Libre Affiliate URL，返回 `302 Found`。

---

## 6. 数据源适配器与 2026 合规策略

1. **Amazon MX（Keepa → Amazon Creators API 平滑切换）**
   - Keepa API 使用 `domain=11`（`amazon.com.mx`），通过 Redis 追踪 `tokensLeft` 令牌桶，优先保障 B 端核验与 C 端实时查链接。
   - 2026 年 5 月起 PA-API 5.0 已退役，官方接口切换为 **Amazon Creators API**（OAuth 2.0 / Login with Amazon v3.x，硬门槛为近 30 天 ≥ 10 笔合格推广单）。满 10 单后只需在 `.env` 配置 `AMAZON_PROVIDER=creators_api` 即可无缝切换，Bearer Token 缓存于 Redis 并提前 60 秒自动刷新。
   - 前端强制展示 `Actualizado hace X min` 价格更新时间，符合 Amazon Associates 展示规范。
2. **Mercado Libre MX（`site_id=MLM`）**
   - 支持 `official`（OAuth2）与 `fallback`（第三方代理/Apify 或本地演示模式）两种适配器，通过 `ML_PROVIDER` 环境变量切换。
   - 热门查询结果在 Redis 缓存 2–6 小时，大幅压缩外部 API 调用成本。

---

## 7. 异步队列与定时任务（ARQ Worker）

| 任务名称 | 触发方式 | 职责 |
| :--- | :--- | :--- |
| `verify_and_enrich_coupon` | B 端提报后立即入队 | 解析商品 → 拉取 Keepa/平台现价与历史均价 → 计算防假折结论 → 调 LLM 生成墨西哥西语文案 + WA/FB 推文 → 置 `pending_review` 并推送管理员通知 |
| `expire_and_audit_coupons` | 每 30 分钟 Cron | 自动下线过期券；对 `reported_invalid_count >= 3` 的活跃券自动降权/暂停并通知复核 |
| `verify_active_clearance_prices` | 每 6 小时 Cron | 抽检活跃清仓品原价是否被卖家偷偷调高导致折后价失真 |
| `snapshot_hot_ml_prices` | 每日 04:00 MX 时间 Cron | 对本地热门美客多商品抓现价写入 `price_snapshots`，沉淀自有历史价库 |

---

## 8. API 契约清单（MVP 12 接口）

| 分组 | Method & Path | 说明 |
| :--- | :--- | :--- |
| C 端 | `GET /api/v1/deals` | 首页清仓与精选列表（品类/平台/排序/分页） |
| C 端 | `GET /api/v1/deals/{slug}` | 单品领码落地页详情（含历史价点位与同品类平替） |
| C 端 | `GET /api/v1/search` | 全品类混合搜索比价 + B 端高亮 + 公开券/银行券兜底 |
| C 端 | `POST /api/v1/tools/check-url` | 贴链接查历史价防伪 + 跨平台比价 + 平替推荐 |
| C 端 | `POST /api/v1/coupons/{id}/feedback` | 用户反馈有效/失效（累计失效自动触发保护） |
| C 端 | `POST /api/v1/events/copy` | 记录复制折扣码埋点 |
| 跳转 | `GET /go/{short_code}` | 记录出站点击并 302 跳转至带联盟 Tag 目标链接 |
| B 端 | `POST /api/v1/seller/submissions` | 中文提报清仓码，返回 `lookup_token` 并触发 Worker |
| B 端 | `GET /api/v1/seller/submissions/{lookup_token}` | 免注册查询审核进度与点击/复制数据 |
| Admin | `GET /api/v1/admin/submissions` | 按状态查看待审与已上线券（附防伪数据与群推文案） |
| Admin | `PATCH /api/v1/admin/coupons/{id}` | 一键审核通过/驳回、编辑西语文案、配置商业置顶权重 |
| Admin | `GET /api/v1/admin/insights/search-gaps` | 高频无清仓码搜索词排行（B 端招商弹药库） |

---

## 9. 部署与运维（达拉斯单机极简方案）

- **选址**：美国达拉斯 4C8G VPS（至墨西哥城约 25–35ms 延迟）+ 免费 Cloudflare CDN & Turnstile。
- **编排**：`infra/docker-compose.yml` 统一运行 `caddy`、`web`、`api`、`worker`、`postgres`、`redis`。
- **备份**：宿主机每日 `cron` 执行 `pg_dump | gzip` 上传至 Cloudflare R2。
