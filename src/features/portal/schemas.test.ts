import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import {
  STEP_FIELDS,
  applicationSchema,
  portalLoginSchema,
  portalRegisterSchema,
  toApplicationFormValues,
  toDraftPayload,
  type ApplicationFormValues,
} from "@/features/portal/schemas"
import { makeApplication } from "@/test/fixtures"

// 日期规则都和“今天”比较，固定系统时间让结果可复现
beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-02T10:00:00"))
})
afterAll(() => {
  vi.useRealTimers()
})

const VALID: ApplicationFormValues = {
  type: "visa",
  purpose: "应邀赴境内洽谈合作，停留两周。",
  intendedArrivalDate: "2027-01-10",
  intendedStayDays: "14",
  surname: "Smith",
  givenNames: "John Paul",
  nativeName: "",
  sex: "M",
  dateOfBirth: "1990-05-01",
  placeOfBirth: "London",
  nationality: "GBR",
  maritalStatus: "single",
  occupation: "",
  address: "",
  phone: "+44 20 7946 0000",
  email: "john@example.com",
  passportNumber: "123456789",
  passportIssuingCountry: "GBR",
  passportIssuingAuthority: "HMPO",
  passportIssueDate: "2020-01-01",
  passportExpiryDate: "2030-01-01",
}

/** 校验后返回 { 字段: 第一条错误 }，通过时为空对象 */
function errors(values: Partial<ApplicationFormValues>) {
  const result = applicationSchema.safeParse({ ...VALID, ...values })
  if (result.success) return {}
  const map: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const key = issue.path.join(".")
    map[key] ??= issue.message
  }
  return map
}

describe("applicationSchema: common fields", () => {
  it("accepts a complete visa application", () => {
    expect(errors({})).toEqual({})
  })

  it("asks for an application type when none is selected", () => {
    expect(errors({ type: "" as ApplicationFormValues["type"] }).type).toBe("请选择申请类型")
  })

  it("purpose must be 10–500 characters", () => {
    expect(errors({ purpose: "太短了" }).purpose).toBe("请用至少 10 个字说明申请事由")
    expect(errors({ purpose: "字".repeat(501) }).purpose).toBe("最多 500 个字符")
    expect(errors({ purpose: "字".repeat(500) }).purpose).toBeUndefined()
  })

  it.each(["张", "Smith1", "-Smith", ""])("rejects names that are not MRZ Latin letters: %s", (surname) => {
    expect(errors({ surname }).surname).toBeDefined()
  })

  it.each(["O'Brien", "Jean-Luc", "Van Der Berg"])("allows apostrophes, hyphens and spaces: %s", (surname) => {
    expect(errors({ surname }).surname).toBeUndefined()
  })

  it.each([
    ["1234", false],
    ["12345", true],
    ["A".repeat(17), true],
    ["A".repeat(18), false],
    ["E1234-567", false],
  ])("passport number %s is valid: %s", (passportNumber, ok) => {
    expect(errors({ passportNumber }).passportNumber === undefined).toBe(ok)
  })

  it("birth date and issue date cannot be in the future", () => {
    expect(errors({ dateOfBirth: "2026-12-03" }).dateOfBirth).toBe("出生日期不能晚于今天")
    expect(errors({ passportIssueDate: "2026-12-03" }).passportIssueDate).toBe("签发日期不能晚于今天")
    expect(errors({ dateOfBirth: "2026-12-02" }).dateOfBirth).toBeUndefined()
  })

  it("passport expiry must be after the issue date", () => {
    expect(errors({ passportIssueDate: "2020-01-01", passportExpiryDate: "2020-01-01" }).passportExpiryDate).toBe(
      "有效期需晚于签发日期"
    )
  })

  it("email and phone formats", () => {
    expect(errors({ email: "not-an-email" }).email).toBe("邮箱格式不正确")
    expect(errors({ phone: "123" }).phone).toBe("请输入有效的联系电话")
  })
})

describe("applicationSchema: rules that depend on the application type", () => {
  it("visa: arrival date cannot be in the past, today is allowed", () => {
    expect(errors({ intendedArrivalDate: "2026-12-01" }).intendedArrivalDate).toBe("计划入境日期不能早于今天")
    expect(errors({ intendedArrivalDate: "2026-12-02" }).intendedArrivalDate).toBeUndefined()
  })

  it("residence permit: entry date cannot be in the future", () => {
    const base = { type: "residence_permit" as const, intendedStayDays: "365" }
    expect(errors({ ...base, intendedArrivalDate: "2026-12-03" }).intendedArrivalDate).toBe("入境日期不能晚于今天")
    expect(errors({ ...base, intendedArrivalDate: "2026-11-01" })).toEqual({})
  })

  it.each([
    ["visa", "0", false],
    ["visa", "1", true],
    ["visa", "180", true],
    ["visa", "181", false],
    ["residence_permit", "90", false],
    ["residence_permit", "91", true],
    ["residence_permit", "1825", true],
    ["residence_permit", "1826", false],
    ["travel_document", "90", true],
    ["travel_document", "91", false],
  ] as const)("%s staying %s days is valid: %s", (type, days, ok) => {
    const arrival = type === "residence_permit" ? "2026-11-01" : "2027-01-10"
    const result = errors({ type, intendedArrivalDate: arrival, intendedStayDays: days })
    expect(result.intendedStayDays === undefined).toBe(ok)
  })

  it.each(["", "abc", "1.5", "-3", "12345"])("asks for a number when stay days is not a 1–4 digit integer: %s", (days) => {
    expect(errors({ intendedStayDays: days }).intendedStayDays).toBe("请输入天数")
  })

  it("permanent residence does not check stay days", () => {
    expect(errors({ type: "permanent_residence", intendedArrivalDate: "2020-01-01", intendedStayDays: "" })).toEqual(
      {}
    )
  })

  it("rejects an expired passport (except for travel documents)", () => {
    expect(errors({ passportExpiryDate: "2026-12-02" }).passportExpiryDate).toBe("护照已过期，请先换发后再提交申请")
    expect(
      errors({ type: "travel_document", intendedStayDays: "14", passportExpiryDate: "2024-01-01" }).passportExpiryDate
    ).toBeUndefined()
  })

  it("visa passport must be valid after the arrival date", () => {
    expect(
      errors({ intendedArrivalDate: "2027-06-01", passportExpiryDate: "2027-05-01" }).passportExpiryDate
    ).toBe("护照有效期需晚于计划入境日期")
  })

  it("residence permit does not compare passport expiry with the entry date", () => {
    expect(
      errors({
        type: "residence_permit",
        intendedArrivalDate: "2026-11-01",
        intendedStayDays: "365",
        passportExpiryDate: "2027-01-01",
      })
    ).toEqual({})
  })
})

describe("form and API conversions", () => {
  it("toDraftPayload uppercases names and collapses spaces", () => {
    const payload = toDraftPayload({ ...VALID, surname: "van  der berg", givenNames: "anna   maria" })
    expect(payload.surname).toBe("VAN DER BERG")
    expect(payload.givenNames).toBe("ANNA MARIA")
    expect(payload.intendedStayDays).toBe(14)
  })

  it("stores 0 stay days for permanent residence and for invalid input", () => {
    expect(toDraftPayload({ ...VALID, type: "permanent_residence", intendedStayDays: "365" }).intendedStayDays).toBe(0)
    expect(toDraftPayload({ ...VALID, intendedStayDays: "abc" }).intendedStayDays).toBe(0)
  })

  it("toApplicationFormValues returns a fresh empty form without an application", () => {
    const a = toApplicationFormValues()
    const b = toApplicationFormValues()
    expect(a.type).toBe("")
    expect(a).not.toBe(b)
  })

  it("toApplicationFormValues maps an application back, showing 0 stay days as empty", () => {
    const values = toApplicationFormValues(makeApplication({ intendedStayDays: 30 }))
    expect(values.intendedStayDays).toBe("30")
    expect(values.surname).toBe("SMITH")
    expect(toApplicationFormValues(makeApplication({ intendedStayDays: 0 })).intendedStayDays).toBe("")
  })
})

describe("STEP_FIELDS", () => {
  it("the six wizard steps cover every field exactly once", () => {
    const fields = STEP_FIELDS.flat()
    expect(STEP_FIELDS).toHaveLength(6)
    expect(new Set(fields).size).toBe(fields.length)
    expect([...fields].sort()).toEqual(Object.keys(VALID).sort())
  })
})

describe("portal accounts", () => {
  it("login requires an email and a password", () => {
    expect(portalLoginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true)
    expect(portalLoginSchema.safeParse({ email: "a", password: "x" }).success).toBe(false)
    expect(portalLoginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false)
  })

  const account = {
    fullName: "John Smith",
    email: "john@example.com",
    phone: "13800138000",
    password: "Secret12345",
    confirmPassword: "Secret12345",
  }

  it("accepts a complete registration", () => {
    expect(portalRegisterSchema.safeParse(account).success).toBe(true)
  })

  it("reports a password mismatch on confirmPassword", () => {
    const result = portalRegisterSchema.safeParse({ ...account, confirmPassword: "Secret12346" })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]).toMatchObject({ path: ["confirmPassword"], message: "两次输入的密码不一致" })
  })
})
