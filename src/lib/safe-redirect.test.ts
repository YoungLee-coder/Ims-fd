import { describe, expect, it } from "vitest"

import { safePortalNext, safeStaffNext } from "@/lib/safe-redirect"

/** 浏览器会把这些写法解析成外站地址，必须一律回落到默认页（开放重定向防护）。 */
const EXTERNAL = [
  "https://evil.com",
  "//evil.com",
  "/\\evil.com",
  "\\\\evil.com",
  "/\t/evil.com",
  "/\n/evil.com",
  "javascript:alert(1)",
  "http://localhost:3000/dashboard",
]

describe("safeStaffNext", () => {
  it("没有 next 时回到工作台", () => {
    expect(safeStaffNext(null)).toBe("/dashboard")
    expect(safeStaffNext("")).toBe("/dashboard")
  })

  it("保留站内后台路径及其查询参数和锚点", () => {
    expect(safeStaffNext("/applications/42?tab=docs#history")).toBe("/applications/42?tab=docs#history")
  })

  it.each(EXTERNAL)("拒绝外站地址 %s", (next) => {
    expect(safeStaffNext(next)).toBe("/dashboard")
  })

  it.each(["/portal", "/portal/applications", "/login", "/login?next=/x", "/register"])(
    "不能跳去门户或登录注册页：%s",
    (next) => {
      expect(safeStaffNext(next)).toBe("/dashboard")
    }
  )

  it("只按路径段判断前缀，/portals 和 /login-help 不受影响", () => {
    expect(safeStaffNext("/portals")).toBe("/portals")
    expect(safeStaffNext("/login-help")).toBe("/login-help")
  })

  it("百分号编码的 %09 只是普通路径，仍留在站内", () => {
    expect(safeStaffNext("/%09/evil.com")).toBe("/%09/evil.com")
  })

  it("会把 ../ 规范化后再判断，绕不进门户", () => {
    expect(safeStaffNext("/reports/../portal/applications")).toBe("/dashboard")
  })
})

describe("safePortalNext", () => {
  const fallback = "/portal/applications"

  it("没有 next 时回到我的申请", () => {
    expect(safePortalNext(null)).toBe(fallback)
  })

  it("保留门户内部路径", () => {
    expect(safePortalNext("/portal/applications/7?step=3")).toBe("/portal/applications/7?step=3")
    expect(safePortalNext("/portal/notifications")).toBe("/portal/notifications")
  })

  it.each(EXTERNAL)("拒绝外站地址 %s", (next) => {
    expect(safePortalNext(next)).toBe(fallback)
  })

  it.each(["/dashboard", "/admin/audit", "/portal/login", "/portal/register", "/portalx"])(
    "申请人不能跳去后台或门户登录注册页：%s",
    (next) => {
      expect(safePortalNext(next)).toBe(fallback)
    }
  )
})
