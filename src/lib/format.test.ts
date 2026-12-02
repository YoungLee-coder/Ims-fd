import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { EXPIRY_WARNING_DAYS } from "@/lib/constants"
import {
  formatDate,
  formatDateTime,
  formatFileSize,
  formatRelative,
  fullName,
  getValidity,
  initials,
  mrzLine,
} from "@/lib/format"

describe("formatDate / formatDateTime", () => {
  it("空值显示破折号", () => {
    expect(formatDate(null)).toBe("—")
    expect(formatDate(undefined)).toBe("—")
    expect(formatDateTime("")).toBe("—")
  })

  it("按 yyyy-MM-dd 和 yyyy-MM-dd HH:mm 格式化", () => {
    expect(formatDate("2026-03-05")).toBe("2026-03-05")
    expect(formatDateTime("2026-03-05T14:07:00")).toBe("2026-03-05 14:07")
  })
})

describe("formatRelative", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-02T12:00:00"))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("从未发生时显示“从未”", () => {
    expect(formatRelative(null, "zh-CN")).toBe("从未")
  })

  it("中文用“…前”的写法", () => {
    expect(formatRelative("2026-12-02T09:00:00", "zh-CN")).toBe("3 小时前")
  })

  it("英文用 date-fns 自带的 ago 后缀", () => {
    expect(formatRelative("2026-12-02T09:00:00", "en")).toBe("3 hours ago")
  })
})

describe("formatFileSize", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1024, "1.0 KB"],
    [1536, "1.5 KB"],
    [1024 * 1024 - 1, "1024.0 KB"],
    [1024 * 1024, "1.0 MB"],
    [10 * 1024 * 1024, "10.0 MB"],
  ])("%i 字节 → %s", (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected)
  })
})

describe("getValidity（证件有效期）", () => {
  const today = new Date("2026-12-02T00:00:00")

  it("没有到期日的是长期有效", () => {
    expect(getValidity(null, today)).toEqual({ state: "permanent", daysLeft: null })
  })

  it("已过期", () => {
    expect(getValidity("2026-12-01", today)).toEqual({ state: "expired", daysLeft: -1 })
  })

  it("当天到期还算即将到期，不算过期", () => {
    expect(getValidity("2026-12-02", today)).toEqual({ state: "expiring", daysLeft: 0 })
  })

  it(`剩余 ${EXPIRY_WARNING_DAYS} 天以内提示即将到期，多一天就是有效`, () => {
    const atLimit = new Date(today)
    atLimit.setDate(atLimit.getDate() + EXPIRY_WARNING_DAYS)
    const beyond = new Date(today)
    beyond.setDate(beyond.getDate() + EXPIRY_WARNING_DAYS + 1)
    const iso = (d: Date) => d.toLocaleDateString("sv-SE")

    expect(getValidity(iso(atLimit), today).state).toBe("expiring")
    expect(getValidity(iso(beyond), today)).toEqual({ state: "valid", daysLeft: EXPIRY_WARNING_DAYS + 1 })
  })
})

describe("姓名展示", () => {
  it("fullName 拼接姓和名并去掉多余空格", () => {
    expect(fullName({ surname: "SMITH", givenNames: "JOHN" })).toBe("SMITH JOHN")
    expect(fullName({ surname: "SMITH", givenNames: "" })).toBe("SMITH")
  })

  it("中文姓名取最后两个字作头像", () => {
    expect(initials("欧阳娜娜")).toBe("娜娜")
    expect(initials("张三")).toBe("张三")
  })

  it("拉丁姓名取前两个单词首字母", () => {
    expect(initials("john ronald reuel tolkien")).toBe("JR")
    expect(initials("  smith ")).toBe("S")
  })
})

describe("mrzLine（护照机读区首行）", () => {
  it("固定 44 位，用 < 填充", () => {
    const line = mrzLine({ surname: "SMITH", givenNames: "JOHN" }, "GBR")
    expect(line).toBe("P<GBRSMITH<<JOHN" + "<".repeat(44 - 16))
    expect(line).toHaveLength(44)
  })

  it("去掉重音符号、标点，并把空格换成 <", () => {
    expect(mrzLine({ surname: "Müller-Lüdenscheidt", givenNames: "José María" }, "DEU")).toMatch(
      /^P<DEUMULLERLUDENSCHEIDT<<JOSE<MARIA<+$/
    )
  })

  it("超长姓名截断到 44 位", () => {
    expect(mrzLine({ surname: "A".repeat(60), givenNames: "B" }, "UTO")).toHaveLength(44)
  })
})
