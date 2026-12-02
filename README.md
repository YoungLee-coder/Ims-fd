# IMS 前端 · 移民管理系统

移民局内部业务系统的前端，基于 Next.js 16（App Router）+ React 19 + Tailwind CSS v4 + shadcn/ui。

## 启动

```bash
pnpm install
cp .env.example .env.local   # 可选；不设置时也会请求线上 API
pnpm dev
```

打开 http://localhost:3000 。线上目前预置了管理员 `admin` / `Admin@2026`，登录页可直接点选填入。

## 申请人门户

面向申请人的自助服务门户挂在 `/portal`，与内部系统共用同一套前端工程，但**账号表、会话与路由都完全隔离**：

| 地址 | 说明 |
| --- | --- |
| `/portal/register` | 注册申请人账号（姓名 / 邮箱 / 手机 / 密码），注册成功即登录 |
| `/portal/login` | 申请人登录（邮箱 + 密码） |
| `/portal/applications` | 我的申请：草稿与办理进度 |
| `/portal/applications/new` | 新建申请（六步向导，材料清单随申请类型变化） |
| `/portal/applications/:id` | 申请详情与办理进度时间线 |
| `/portal/notifications` | 通知：申请状态变更、材料核验结果，可开关邮件提醒 |

### 申请人办事流程

1. **注册账号** → 自动登录并进入门户。
2. **新建申请** → 按向导填写：申请类型 → 申请事项 → 个人信息 → 护照信息 → 申请材料 → 确认提交。
   - 不同申请类型的日期含义、停留天数范围、护照要求和材料清单都不同，选好类型后会先列出需准备的材料，详见 [docs/application-requirements.md](docs/application-requirements.md)。
   - 填完申请事项后每一步都会存为草稿，材料上传、中途离开都不会丢数据。
   - 校验不通过时服务端会返回逐字段错误，并自动跳回出错的步骤。
3. **提交** → 生成申请编号，状态变为「待受理」，进入受理机关的审核流程。
4. **查看进度** → 详情页按时间线展示每次状态流转、受理意见与关联档案编号。
5. **补充或撤回** → 「待补件」时按受理意见补交材料；受理前可自行撤回，草稿可直接删除。
6. **接收提醒** → 受理、补件、通过、驳回和材料核验驳回都会出现在页头铃铛里，点击直达申请详情；开启邮件提醒后同时发到注册邮箱。

状态机：`draft`（草稿）→ `submitted`（待受理）→ `under_review`（审核中）→ `approved` / `rejected`；
中途可因材料不齐转 `supplement_required`（待补件），申请人可在受理前转 `withdrawn`（已撤回）。
处于草稿以外的状态时，申请人不能再修改申请内容。

## 已完成模块

- 用户与权限：登录、账号申请（注册后待审核）、用户管理（审批 / 停用 / 分配角色）、角色与权限矩阵
- 申请人档案：档案列表（检索 / 筛选 / 分页）、新建与编辑、个人信息详情
- 证件管理：证件登记与编辑、扫描件上传、有效期提醒、核验通过 / 驳回
- 工作台：业务概况与证件到期提醒
- 申请人门户：注册 / 登录、按申请类型的六步申请向导与分项材料上传、我的申请、申请详情与进度时间线、撤回与删除草稿

- 申请受理：工作人员查看申请、开始审核、要求补件、通过建档或驳回；通过且尚未建档时由后端建立档案并回填档案编号
- 审批工作流：受理 → 初审 → 终审 → 办结的多级审批，初审人不能终审（双人复核），每次决定留存审批意见记录，详见 [docs/approval-workflow.md](docs/approval-workflow.md)
- 文件上传与核验：上传前校验格式、文件头、大小与份数；工作人员可代传扫描件并逐份标记核验状态，材料全部核验通过才能通过审批，详见 [docs/document-verification.md](docs/document-verification.md)
- 报表与统计（`/reports`，需 `applicant.read`）：按近 7 / 30 / 90 天、今年、全部或自定义范围统计申请量、通过率、平均处理时长、在办与超期，按日或按月的办理趋势、状态分布、按申请类型、审批人工作量，可导出 CSV，详见 [docs/reports.md](docs/reports.md)
- 通知：页头铃铛显示未读数，点击跳转到相关申请或页面，可全部标为已读；工作人员 `/notifications`、申请人 `/portal/notifications` 查看全部通知并开关邮件提醒，详见 [docs/notifications.md](docs/notifications.md)
- 审计日志（`/admin/audit`，需 `user.read` 或 `role.read`）：记录谁在何时对什么对象做了什么操作，可按关键词、操作人类型、动作、日期范围和对象筛选，查看单条详情并跳转到对应档案或申请，按筛选条件导出 CSV；档案详情与申请详情里可直接查看该对象的操作记录，详见 [docs/audit-log.md](docs/audit-log.md)

## 测试

单元测试用 [Vitest](https://vitest.dev)，测试文件与被测代码放在一起（`*.test.ts`），共用的测试数据在 `src/test/`。

```bash
pnpm test             # 跑一遍全部单元测试
pnpm test:watch       # 改代码时自动重跑
pnpm test:coverage    # 生成覆盖率报告，打开 coverage/index.html 查看
pnpm test:ui          # 在浏览器里打开测试面板（含覆盖率），改代码后自动重跑
```

`pnpm test:ui` 启动后，终端会打印带 token 的地址（`http://localhost:51204/__vitest__/?token=…`），要用这个完整地址打开；不带 token 会显示需要认证。面板左侧是测试树，右上角的按钮可以切到覆盖率，逐行查看哪些代码被测到。

覆盖的业务规则：多级审批状态机与双人复核（`workflow.ts`）、各申请类型的材料清单与表单校验（`requirements.ts`、`schemas.ts`）、上传前的格式 / 文件头 / 大小 / 份数校验（`upload.ts`）、登录后跳转的开放重定向防护（`safe-redirect.ts`）、证件有效期、CSV 导出与多语言翻译。

每次推送到 `main` 或提交 PR 时，GitHub Actions（`.github/workflows/ci.yml`）会依次运行 lint、类型检查、i18n 检查、单元测试（含覆盖率）和生产构建；覆盖率摘要显示在运行页面上，完整报告可从 Artifacts 下载。

## 对接后端

所有接口集中在 `src/lib/api/endpoints.ts`，请求与响应类型在 `src/types/index.ts`。

1. 请求默认发往 `https://ims-api.bcyheung.workers.dev/api/v1`。需要换地址时设置 `NEXT_PUBLIC_API_BASE_URL` 后重新构建。Vercel 上这个变量要配在项目环境变量里，改完需要重新部署。
2. 后端约定：
   - 鉴权：`POST /auth/login` 返回 `accessToken`，之后请求携带 `Authorization: Bearer <token>`；401 时前端自动跳转登录页。
   - 错误体：`{ code, message, fieldErrors? }`，`fieldErrors` 会回填到对应表单字段。
   - 分页：`?page&pageSize`，返回 `{ items, total, page, pageSize }`。
   - 附件：`POST /documents/:id/attachments`，`multipart/form-data`，字段名 `files`。
3. `GET /auth/me` 需返回 `permissions`（权限码数组），前端据此控制菜单、页面和按钮。权限码清单见 `src/lib/permissions.ts`。
4. 门户是一套**独立的登录域**，令牌与内部系统互不通用：

   | 接口 | 说明 |
   | --- | --- |
   | `POST /portal/auth/register` | `ApplicantRegisterPayload -> ApplicantLoginResult`，注册成功即返回令牌 |
   | `POST /portal/auth/login` | `ApplicantLoginPayload -> ApplicantLoginResult` |
   | `GET /portal/auth/me` | `-> ApplicantAccount` |
   | `GET /portal/applications` | `?status` → `Application[]`（按更新时间倒序） |
   | `POST /portal/applications` | `Partial<ApplicationDraftPayload> -> Application`，创建草稿 |
   | `GET` / `PUT /portal/applications/:id` | 详情 / 更新草稿（仅 `draft` 可改） |
   | `POST /portal/applications/:id/submit` | 提交，生成 `applicationNo` 并转 `submitted` |
   | `POST /portal/applications/:id/withdraw` | 受理前撤回 |
   | `POST /portal/applications/:id/attachments` | `multipart/form-data`，字段名 `files` |

   后台必须自行校验 `accountId` 归属：越权访问他人申请时应返回 **404**（而非 403），前端据此按“不存在”处理。

5. 后端相对前端初版新增、现已接上的接口：

   | 接口 | 说明 |
   | --- | --- |
   | `GET /applications` | 工作人员申请队列，分页，`status`、`keyword` |
   | `GET /applications/:id` | 申请详情 |
   | `POST /applications/:id/decision` | `{ action, note? }`，`action` 为 `start_review` / `request_supplement` / `approve` / `reject` |
   | `GET /reports?from&to` | 申请量、通过率、平均处理天数、趋势、按类型、审批人工作量、在办与超期 |
   | `GET /notifications`、`POST /notifications/:id/read`、`POST /notifications/read-all` | 工作人员通知，带 `category` 与 `link` |
   | `GET` / `PUT /notifications/preferences` | 邮件提醒开关 `{ emailEnabled }` |
   | `/portal/notifications` 下的同名接口 | 门户通知 |
   | `GET /audit-logs` | 审计日志，分页；`keyword`、`actorType`、`action`、`resourceType`、`resourceId`、`from`、`to`（后端未支持筛选时前端会提示） |

6. 多级审批与材料核验需要后端配合的接口（前端已接好，后端未支持时自动回退为单级审批和普通附件列表）：

   | 接口 | 说明 |
   | --- | --- |
   | `POST /applications/:id/decision` | `action` 新增 `pass_first_review`（初审通过）、`return_to_first_review`（退回初审） |
   | `GET /applications/:id` | 新增返回 `approvalLevel`（当前审批层级）与 `approvals`（审批意见记录） |
   | `GET` / `POST /applications/:id/documents` | 申请材料列表 / 工作人员代传扫描件（`multipart/form-data`，字段 `files`、`category`） |
   | `DELETE /applications/:id/documents/:documentId` | 删除代传且待核验的材料 |
   | `PUT /applications/:id/documents/:documentId/verification` | `{ verification, note }`，标记核验通过或驳回 |

   新增权限码 `application.review`（初审）、`application.approve`（终审）。完整约定见 [docs/approval-workflow.md](docs/approval-workflow.md) 和 [docs/document-verification.md](docs/document-verification.md)。

7. 报表与通知的统计口径、通知触发事件和邮件投递约定见 [docs/reports.md](docs/reports.md)、[docs/notifications.md](docs/notifications.md)；审计日志的动作清单与只追加要求见 [docs/audit-log.md](docs/audit-log.md)。

`src/proxy.ts` 仅根据 `ims_session`（内部）与 `ims_portal_session`（门户）两个 Cookie 做乐观跳转，真正的鉴权必须由后端完成。生产环境建议由后端下发 httpOnly Cookie 取代 localStorage 中的 token。

## 目录

```
src/
  app/(auth)/          工作人员登录、账号申请
  app/(app)/           需登录的业务页面（侧边栏布局）
  app/portal/(auth)/   申请人注册、登录
  app/portal/(app)/    申请人门户（我的申请、申请向导、申请详情）
  features/<模块>/     各模块的接口、hooks、表单与视图
  components/          布局外壳、通用表单字段、状态徽标、shadcn/ui
  lib/api/             请求客户端与接口清单
  lib/upload.ts        上传前的格式与大小校验
  lib/csv.ts           浏览器端生成并下载 CSV（报表、审计日志共用）
docs/                  审批工作流、文件上传与核验、报表与统计、通知、审计日志的使用与设计说明
```

请求客户端按登录域分成 `api`（内部）与 `portalApi`（门户）两个实例，分别读取各自的 token；
401 时只会清理并跳转自己这一侧的会话，因此同一个浏览器可以同时登录内部系统与门户。

## 上线前需替换

- `src/lib/config.ts`：机构名称、ICAO 国家代码（当前为样例代码 `UTO`）。
- `src/components/brand.tsx`：机构标识占位，替换为正式国徽 / 局徽 SVG。
- `src/lib/constants.ts`：国家与部门列表。
