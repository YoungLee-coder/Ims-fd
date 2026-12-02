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
  it("falls back to the dashboard without next", () => {
    expect(safeStaffNext(null)).toBe("/dashboard")
    expect(safeStaffNext("")).toBe("/dashboard")
  })

  it("keeps in-app staff paths with query and hash", () => {
    expect(safeStaffNext("/applications/42?tab=docs#history")).toBe("/applications/42?tab=docs#history")
  })

  it.each(EXTERNAL)("rejects external target %s", (next) => {
    expect(safeStaffNext(next)).toBe("/dashboard")
  })

  it.each(["/portal", "/portal/applications", "/login", "/login?next=/x", "/register"])(
    "cannot redirect to the portal or login/register pages: %s",
    (next) => {
      expect(safeStaffNext(next)).toBe("/dashboard")
    }
  )

  it("matches whole path segments, so /portals and /login-help are allowed", () => {
    expect(safeStaffNext("/portals")).toBe("/portals")
    expect(safeStaffNext("/login-help")).toBe("/login-help")
  })

  it("treats a percent-encoded %09 as a normal same-site path", () => {
    expect(safeStaffNext("/%09/evil.com")).toBe("/%09/evil.com")
  })

  it("normalizes ../ before checking, so it cannot reach the portal", () => {
    expect(safeStaffNext("/reports/../portal/applications")).toBe("/dashboard")
  })
})

describe("safePortalNext", () => {
  const fallback = "/portal/applications"

  it("falls back to my applications without next", () => {
    expect(safePortalNext(null)).toBe(fallback)
  })

  it("keeps portal paths", () => {
    expect(safePortalNext("/portal/applications/7?step=3")).toBe("/portal/applications/7?step=3")
    expect(safePortalNext("/portal/notifications")).toBe("/portal/notifications")
  })

  it.each(EXTERNAL)("rejects external target %s", (next) => {
    expect(safePortalNext(next)).toBe(fallback)
  })

  it.each(["/dashboard", "/admin/audit", "/portal/login", "/portal/register", "/portalx"])(
    "applicants cannot redirect to the staff console or portal login/register: %s",
    (next) => {
      expect(safePortalNext(next)).toBe(fallback)
    }
  )
})
