# IMS 前端 · Immigration Management System (Frontend)

> **后端仓库 / Backend repository:** [bcyheung/Imd-bd](https://github.com/bcyheung/Imd-bd)
> **线上 API / Live API:** `https://ims-api.bcyheung.workers.dev/api/v1`

[中文](#中文) · [English](#english)

这是我们小组的课程期末项目（Final Project）：一套移民管理系统的前端，包含工作人员使用的内部业务系统和面向申请人的自助服务门户。

This is our group's course final project: the frontend of an immigration management system. It has an internal back-office system for staff and a self-service portal for applicants.

**技术栈 / Tech stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · shadcn/ui · TanStack Query · React Hook Form + Zod · Vitest

---

<a id="中文"></a>

## 中文

### 快速开始

```bash
pnpm install
cp .env.example .env.local   # 可选；不设置时直接请求线上 API
pnpm dev
```

打开 http://localhost:3000 。线上预置了管理员账号 `admin` / `Admin@2026`，登录页可一键填入。

### 系统组成

| 部分 | 入口 | 使用者 |
| --- | --- | --- |
| 内部业务系统 | `/login` | 移民局工作人员、审批人、管理员 |
| 申请人门户 | `/portal` | 办理签证 / 居留等业务的申请人 |

两者在同一个前端工程里，但**账号表、会话与路由完全隔离**，同一个浏览器可以同时登录两边。

### 功能模块

**内部业务系统**

- **用户与权限**：登录、账号申请（注册后待审核）、用户管理（审批 / 停用 / 分配角色）、角色与权限矩阵
- **申请人档案**：档案列表（检索 / 筛选 / 分页）、新建与编辑、个人信息详情
- **证件管理**：证件登记与编辑、扫描件上传、有效期提醒、核验通过 / 驳回
- **工作台**：业务概况与证件到期提醒
- **申请受理**：查看申请、开始审核、要求补件、通过建档或驳回；通过且尚未建档时由后端建档并回填档案编号
- **多级审批**：受理 → 初审 → 终审 → 办结，初审人不能终审（双人复核），每次决定都留存审批意见 — [docs/approval-workflow.md](docs/approval-workflow.md)
- **材料上传与核验**：上传前校验格式、文件头、大小与份数；工作人员可代传扫描件并逐份核验，材料全部通过才能审批通过 — [docs/document-verification.md](docs/document-verification.md)
- **报表与统计**（`/reports`）：按时间范围统计申请量、通过率、平均处理时长、在办与超期、办理趋势、状态分布、类型分布、审批人工作量，可导出 CSV — [docs/reports.md](docs/reports.md)
- **通知**：页头铃铛显示未读数，点击跳转相关页面，可全部标为已读并开关邮件提醒 — [docs/notifications.md](docs/notifications.md)
- **审计日志**（`/admin/audit`）：记录谁在何时对什么对象做了什么，支持多条件筛选、查看详情、跳转对象、导出 CSV — [docs/audit-log.md](docs/audit-log.md)
- **多语言**：界面文案集中管理，构建前自动检查翻译完整性（`pnpm i18n:check`）

**申请人门户**

| 地址 | 说明 |
| --- | --- |
| `/portal/register` | 注册（姓名 / 邮箱 / 手机 / 密码），注册成功即登录 |
| `/portal/login` | 邮箱 + 密码登录 |
| `/portal/applications` | 我的申请：草稿与办理进度 |
| `/portal/applications/new` | 新建申请（六步向导，材料清单随申请类型变化） |
| `/portal/applications/:id` | 申请详情与进度时间线 |
| `/portal/notifications` | 状态变更、材料核验结果通知，可开关邮件提醒 |

### 申请人办事流程

1. **注册账号**，自动登录进入门户。
2. **新建申请**：申请类型 → 申请事项 → 个人信息 → 护照信息 → 申请材料 → 确认提交。
   - 不同类型的日期含义、停留天数、护照要求和材料清单各不相同，详见 [docs/application-requirements.md](docs/application-requirements.md)。
   - 每一步自动存为草稿，中途离开不会丢数据。
   - 服务端校验失败时返回逐字段错误，并自动跳回出错的步骤。
3. **提交**：生成申请编号，状态变为「待受理」。
4. **查看进度**：详情页以时间线展示每次状态流转、受理意见和关联档案编号。
5. **补充或撤回**：「待补件」时按意见补交材料；受理前可撤回，草稿可直接删除。
6. **接收提醒**：受理、补件、通过、驳回和材料核验结果都会推送到铃铛，开启后同步发送邮件。

**状态机**：`draft`（草稿）→ `submitted`（待受理）→ `under_review`（审核中）→ `approved` / `rejected`；
材料不齐时可转 `supplement_required`（待补件）；受理前申请人可转 `withdrawn`（已撤回）。草稿以外的状态不能再修改申请内容。

### 测试与 CI

单元测试使用 [Vitest](https://vitest.dev)，测试文件与被测代码放在一起（`*.test.ts`），共用测试数据在 `src/test/`。

```bash
pnpm test             # 运行全部单元测试
pnpm test:watch       # 监听模式
pnpm test:coverage    # 生成覆盖率报告（coverage/index.html）
pnpm test:ui          # 浏览器测试面板（含覆盖率）
```

`pnpm test:ui` 启动后需使用终端打印的带 token 的完整地址打开。

覆盖的业务规则：多级审批状态机与双人复核（`workflow.ts`）、各申请类型的材料清单与表单校验（`requirements.ts`、`schemas.ts`）、上传校验（`upload.ts`）、登录跳转的开放重定向防护（`safe-redirect.ts`）、证件有效期、CSV 导出与多语言。

每次推送到 `main` 或提交 PR，GitHub Actions（`.github/workflows/ci.yml`）会依次运行 lint、类型检查、i18n 检查、单元测试（含覆盖率）和生产构建。

### 对接后端

后端代码见 [bcyheung/Imd-bd](https://github.com/bcyheung/Imd-bd)。前端所有接口集中在 `src/lib/api/endpoints.ts`，类型定义在 `src/types/index.ts`。

- **API 地址**：默认 `https://ims-api.bcyheung.workers.dev/api/v1`，可通过 `NEXT_PUBLIC_API_BASE_URL` 覆盖（需重新构建；Vercel 上改完需重新部署）。
- **鉴权**：`POST /auth/login` 返回 `accessToken`，之后携带 `Authorization: Bearer <token>`；401 时自动跳转登录页。
- **权限**：`GET /auth/me` 返回 `permissions` 数组，前端据此控制菜单、页面和按钮，权限码见 `src/lib/permissions.ts`。
- **错误体**：`{ code, message, fieldErrors? }`，`fieldErrors` 回填到对应表单字段。
- **分页**：`?page&pageSize`，返回 `{ items, total, page, pageSize }`。
- **附件**：`multipart/form-data`，字段名 `files`。
- **门户是独立登录域**：令牌与内部系统互不通用；访问他人的申请时后端应返回 **404**（而非 403）。

<details>
<summary>主要接口清单</summary>

**门户**

| 接口 | 说明 |
| --- | --- |
| `POST /portal/auth/register` | 注册，成功即返回令牌 |
| `POST /portal/auth/login` | 登录 |
| `GET /portal/auth/me` | 当前申请人 |
| `GET` / `POST /portal/applications` | 我的申请列表 / 创建草稿 |
| `GET` / `PUT /portal/applications/:id` | 详情 / 更新草稿（仅 `draft` 可改） |
| `POST /portal/applications/:id/submit` | 提交，生成 `applicationNo` |
| `POST /portal/applications/:id/withdraw` | 受理前撤回 |
| `POST /portal/applications/:id/attachments` | 上传材料 |

**内部系统**

| 接口 | 说明 |
| --- | --- |
| `GET /applications`、`GET /applications/:id` | 申请队列（分页，`status`、`keyword`）/ 详情（含 `approvalLevel`、`approvals`） |
| `POST /applications/:id/decision` | `{ action, note? }`：`start_review` / `request_supplement` / `pass_first_review` / `return_to_first_review` / `approve` / `reject` |
| `GET` / `POST /applications/:id/documents` | 申请材料列表 / 工作人员代传 |
| `DELETE /applications/:id/documents/:documentId` | 删除代传且待核验的材料 |
| `PUT /applications/:id/documents/:documentId/verification` | `{ verification, note }` 标记核验结果 |
| `GET /reports?from&to` | 报表统计 |
| `GET /notifications`、`POST /notifications/:id/read`、`POST /notifications/read-all` | 通知 |
| `GET` / `PUT /notifications/preferences` | 邮件提醒开关 |
| `GET /audit-logs` | 审计日志（分页、多条件筛选） |

后端尚未支持多级审批或材料核验时，前端会自动回退为单级审批和普通附件列表。权限码 `application.review` 对应初审，`application.approve` 对应终审。

</details>

`src/proxy.ts` 只根据 `ims_session`（内部）与 `ims_portal_session`（门户）Cookie 做乐观跳转，真正的鉴权由后端完成。

### 目录结构

```
src/
  app/(auth)/          工作人员登录、账号申请
  app/(app)/           需登录的业务页面（侧边栏布局）
  app/portal/(auth)/   申请人注册、登录
  app/portal/(app)/    申请人门户
  features/<模块>/     各模块的接口、hooks、表单与视图
  components/          布局外壳、通用表单字段、状态徽标、shadcn/ui
  lib/api/             请求客户端（api / portalApi）与接口清单
  lib/upload.ts        上传前校验
  lib/csv.ts           浏览器端 CSV 导出
docs/                  各模块的使用与设计说明
```

### 正式部署前需替换

- `src/lib/config.ts`：机构名称、ICAO 国家代码（当前为样例 `UTO`）
- `src/components/brand.tsx`：机构标识占位图
- `src/lib/constants.ts`：国家与部门列表

---

<a id="english"></a>

## English

### Quick start

```bash
pnpm install
cp .env.example .env.local   # optional; without it the app calls the live API
pnpm dev
```

Open http://localhost:3000. The live backend has a seeded admin account, `admin` / `Admin@2026`; the login page can fill it in with one click.

### What's in it

| Part | Entry | Used by |
| --- | --- | --- |
| Internal system | `/login` | Immigration officers, reviewers, administrators |
| Applicant portal | `/portal` | People applying for visas, residence permits, etc. |

Both live in the same frontend project, but their **account tables, sessions and routes are fully separate**, so one browser can be signed in to both at once.

### Features

**Internal system**

- **Users and permissions**: login, account requests (pending approval), user management (approve / disable / assign roles), role–permission matrix
- **Applicant records**: searchable, filterable, paginated list; create, edit and view personal details
- **Identity documents**: register and edit documents, upload scans, expiry reminders, verify or reject
- **Dashboard**: overview figures and upcoming document expiries
- **Application intake**: open an application, start review, request more documents, approve (creating a record when needed) or reject
- **Multi-level approval**: intake → first review → final review → closed. The first reviewer cannot give the final approval (four-eyes rule), and every decision keeps its note — [docs/approval-workflow.md](docs/approval-workflow.md)
- **Document upload and verification**: format, file signature, size and count are checked before upload; staff can upload scans for applicants and verify each file, and an application can only be approved once every document passes — [docs/document-verification.md](docs/document-verification.md)
- **Reports** (`/reports`): volume, approval rate, average processing time, open and overdue cases, trends, status and type breakdowns, reviewer workload, CSV export — [docs/reports.md](docs/reports.md)
- **Notifications**: unread badge in the header, click through to the related page, mark all as read, toggle email alerts — [docs/notifications.md](docs/notifications.md)
- **Audit log** (`/admin/audit`): who did what to which object and when, with filters, detail view, links to the object and CSV export — [docs/audit-log.md](docs/audit-log.md)
- **Internationalization**: all UI strings are centralized, and translation completeness is checked before every build (`pnpm i18n:check`)

**Applicant portal**

| Path | Description |
| --- | --- |
| `/portal/register` | Sign up (name / email / phone / password); signed in right away |
| `/portal/login` | Sign in with email and password |
| `/portal/applications` | My applications: drafts and progress |
| `/portal/applications/new` | New application (six-step wizard; required documents depend on the application type) |
| `/portal/applications/:id` | Application details and progress timeline |
| `/portal/notifications` | Status changes and document verification results, with an email toggle |

### Applicant flow

1. **Sign up** and land in the portal.
2. **Start an application**: type → purpose → personal details → passport → documents → review and submit.
   - Each type has its own date rules, length-of-stay range, passport requirements and document list; see [docs/application-requirements.md](docs/application-requirements.md).
   - Every step is saved as a draft, so leaving halfway loses nothing.
   - If server-side validation fails, field-level errors come back and the wizard jumps to the step that needs fixing.
3. **Submit**: an application number is issued and the status becomes "submitted".
4. **Track progress**: the details page shows every status change, reviewer notes and the linked record number on a timeline.
5. **Supplement or withdraw**: upload more documents when asked; withdraw before intake, or delete a draft.
6. **Get notified**: intake, supplement requests, approval, rejection and document results appear under the bell, and by email if enabled.

**State machine**: `draft` → `submitted` → `under_review` → `approved` / `rejected`;
`supplement_required` when documents are missing; `withdrawn` if the applicant withdraws before intake. Only drafts can be edited.

### Tests and CI

Unit tests use [Vitest](https://vitest.dev). Test files sit next to the code they test (`*.test.ts`); shared fixtures are in `src/test/`.

```bash
pnpm test             # run all unit tests
pnpm test:watch       # watch mode
pnpm test:coverage    # coverage report at coverage/index.html
pnpm test:ui          # browser test UI with coverage
```

`pnpm test:ui` prints a URL with a token; open that full URL.

Covered business rules: the approval state machine and four-eyes rule (`workflow.ts`), document lists and form validation per application type (`requirements.ts`, `schemas.ts`), upload checks (`upload.ts`), open-redirect protection after login (`safe-redirect.ts`), document expiry, CSV export and translations.

On every push to `main` and every pull request, GitHub Actions (`.github/workflows/ci.yml`) runs lint, type checking, the i18n check, unit tests with coverage and a production build.

### Backend integration

The backend code is at [bcyheung/Imd-bd](https://github.com/bcyheung/Imd-bd). All endpoints the frontend calls are in `src/lib/api/endpoints.ts`, with types in `src/types/index.ts`.

- **API base URL**: `https://ims-api.bcyheung.workers.dev/api/v1` by default; override it with `NEXT_PUBLIC_API_BASE_URL` and rebuild (on Vercel, redeploy after changing it).
- **Auth**: `POST /auth/login` returns an `accessToken`, sent as `Authorization: Bearer <token>`; a 401 sends the user back to the login page.
- **Permissions**: `GET /auth/me` returns a `permissions` array that drives menus, pages and buttons; codes are listed in `src/lib/permissions.ts`.
- **Errors**: `{ code, message, fieldErrors? }`; `fieldErrors` are mapped onto form fields.
- **Pagination**: `?page&pageSize`, returning `{ items, total, page, pageSize }`.
- **Attachments**: `multipart/form-data` with the field name `files`.
- **The portal is a separate auth domain**: its tokens don't work on the internal system, and accessing someone else's application should return **404** (not 403).

<details>
<summary>Main endpoints</summary>

**Portal**

| Endpoint | Description |
| --- | --- |
| `POST /portal/auth/register` | Sign up; returns a token |
| `POST /portal/auth/login` | Sign in |
| `GET /portal/auth/me` | Current applicant |
| `GET` / `POST /portal/applications` | List my applications / create a draft |
| `GET` / `PUT /portal/applications/:id` | Details / update a draft (`draft` only) |
| `POST /portal/applications/:id/submit` | Submit; issues an `applicationNo` |
| `POST /portal/applications/:id/withdraw` | Withdraw before intake |
| `POST /portal/applications/:id/attachments` | Upload documents |

**Internal system**

| Endpoint | Description |
| --- | --- |
| `GET /applications`, `GET /applications/:id` | Application queue (paginated; `status`, `keyword`) / details (with `approvalLevel`, `approvals`) |
| `POST /applications/:id/decision` | `{ action, note? }`: `start_review` / `request_supplement` / `pass_first_review` / `return_to_first_review` / `approve` / `reject` |
| `GET` / `POST /applications/:id/documents` | List documents / staff upload |
| `DELETE /applications/:id/documents/:documentId` | Delete a staff-uploaded, unverified document |
| `PUT /applications/:id/documents/:documentId/verification` | `{ verification, note }` to record the result |
| `GET /reports?from&to` | Reports |
| `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all` | Notifications |
| `GET` / `PUT /notifications/preferences` | Email alert toggle |
| `GET /audit-logs` | Audit log (paginated, filterable) |

If the backend doesn't support multi-level approval or document verification yet, the frontend falls back to single-level approval and a plain attachment list. Permission `application.review` covers first review; `application.approve` covers final approval.

</details>

`src/proxy.ts` only does optimistic redirects based on the `ims_session` (internal) and `ims_portal_session` (portal) cookies; real authorization happens on the backend.

### Project structure

```
src/
  app/(auth)/          staff login and account requests
  app/(app)/           signed-in pages (sidebar layout)
  app/portal/(auth)/   applicant sign-up and sign-in
  app/portal/(app)/    applicant portal
  features/<module>/   per-module API calls, hooks, forms and views
  components/          layout shell, shared form fields, status badges, shadcn/ui
  lib/api/             HTTP clients (api / portalApi) and endpoint list
  lib/upload.ts        pre-upload checks
  lib/csv.ts           in-browser CSV export
docs/                  usage and design notes for each module
```

### Before a real deployment

- `src/lib/config.ts`: agency name and ICAO country code (currently the sample code `UTO`)
- `src/components/brand.tsx`: placeholder agency logo
- `src/lib/constants.ts`: country and department lists
