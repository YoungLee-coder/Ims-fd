import { describe, expect, it } from "vitest"

import { accountFields, loginSchema, passwordRule, registerSchema } from "@/features/auth/schemas"

describe("passwordRule（工作人员密码强度）", () => {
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

  it("10 位且含大小写字母和数字时通过", () => {
    expect(passwordRule.safeParse("Abcdefgh12").success).toBe(true)
  })
})

describe("accountFields", () => {
  it.each([
    ["E20417", true],
    ["E2041", false],
    ["e20417", false],
    ["E204170", false],
  ])("工号 %s 是否合法：%s", (employeeId, ok) => {
    expect(accountFields.employeeId.safeParse(employeeId).success).toBe(ok)
  })

  it.each([
    ["admin", true],
    ["zhang.san_01", true],
    ["abc", false],
    ["1admin", false],
    ["Admin", false],
    ["a".repeat(33), false],
  ])("用户名 %s 是否合法：%s", (username, ok) => {
    expect(accountFields.username.safeParse(username).success).toBe(ok)
  })

  it("姓名会去掉首尾空格再判断长度", () => {
    expect(accountFields.fullName.safeParse(" 张 ").success).toBe(false)
    expect(accountFields.fullName.safeParse(" 张三 ").data).toBe("张三")
  })
})

describe("loginSchema", () => {
  it("用户名只有空格时视为未填写", () => {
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

  it("信息齐全时通过", () => {
    expect(registerSchema.safeParse(values).success).toBe(true)
  })

  it("两次密码不一致时报在确认密码上", () => {
    const result = registerSchema.safeParse({ ...values, confirmPassword: "Abcdefgh13" })
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ["confirmPassword"], message: "两次输入的密码不一致" }),
    ])
  })

  it("未选部门时报错", () => {
    expect(registerSchema.safeParse({ ...values, department: "" }).success).toBe(false)
  })
})
