import { describe, expect, it } from "vitest"

import { accountFields, loginSchema, passwordRule, registerSchema } from "@/features/auth/schemas"

describe("passwordRule (staff password strength)", () => {
  it.each([
    ["Short1a", "密码至少 10 位"],
    ["alllowercase1", "需包含大写字母"],
    ["ALLUPPERCASE1", "需包含小写字母"],
    ["NoDigitsHere", "需包含数字"],
  ])("%s → %s", (password, message) => {
    const result = passwordRule.safeParse(password)
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((i) => i.message)).toContain(message)
  })

  it("accepts 10+ characters with upper, lower case and a digit", () => {
    expect(passwordRule.safeParse("Abcdefgh12").success).toBe(true)
  })
})

describe("accountFields", () => {
  it.each([
    ["E20417", true],
    ["E2041", false],
    ["e20417", false],
    ["E204170", false],
  ])("employee ID %s is valid: %s", (employeeId, ok) => {
    expect(accountFields.employeeId.safeParse(employeeId).success).toBe(ok)
  })

  it.each([
    ["admin", true],
    ["zhang.san_01", true],
    ["abc", false],
    ["1admin", false],
    ["Admin", false],
    ["a".repeat(33), false],
  ])("username %s is valid: %s", (username, ok) => {
    expect(accountFields.username.safeParse(username).success).toBe(ok)
  })

  it("trims the full name before checking its length", () => {
    expect(accountFields.fullName.safeParse(" 张 ").success).toBe(false)
    expect(accountFields.fullName.safeParse(" 张三 ").data).toBe("张三")
  })
})

describe("loginSchema", () => {
  it("treats a whitespace-only username as empty", () => {
    const result = loginSchema.safeParse({ username: "   ", password: "x" })
    expect(result.error?.issues[0].message).toBe("请输入用户名")
  })
})

describe("registerSchema", () => {
  const values = {
    fullName: "张三",
    employeeId: "E20417",
    department: "签证审批处",
    email: "zhang@example.com",
    phone: "010-12345678",
    username: "zhangsan",
    password: "Abcdefgh12",
    confirmPassword: "Abcdefgh12",
  }

  it("accepts a complete registration", () => {
    expect(registerSchema.safeParse(values).success).toBe(true)
  })

  it("reports a password mismatch on confirmPassword", () => {
    const result = registerSchema.safeParse({ ...values, confirmPassword: "Abcdefgh13" })
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ["confirmPassword"], message: "两次输入的密码不一致" }),
    ])
  })

  it("requires a department", () => {
    expect(registerSchema.safeParse({ ...values, department: "" }).success).toBe(false)
  })
})
