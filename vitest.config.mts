import { fileURLToPath } from "node:url"

import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // 纯逻辑默认跑在 Node；需要 localStorage 等浏览器 API 的文件在文件头用 @vitest-environment jsdom 单独声明
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // pnpm test:ui 的面板固定在这个端口，演示时地址不变
    api: { port: 51204 },
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      include: [
        "src/features/applications/workflow.ts",
        "src/features/portal/requirements.ts",
        "src/features/portal/schemas.ts",
        "src/features/auth/schemas.ts",
        "src/lib/**/*.ts",
      ],
      // 纯数据表和依赖 Next 运行时的模块不计入单元测试覆盖率
      exclude: ["src/lib/i18n/messages/**", "src/lib/i18n/server.ts", "src/lib/api/**", "src/lib/permissions.ts"],
    },
  },
})
