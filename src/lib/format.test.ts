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
  it("shows a dash for empty values", () => {
    expect(formatDate(null)).toBe("—")
    expect(formatDate(undefined)).toBe("—")
    expect(formatDateTime("")).toBe("—")
  })

  it("formats as yyyy-MM-dd and yyyy-MM-dd HH:mm", () => {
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

  it('shows "never" for a missing time', () => {
    expect(formatRelative(null, "zh-CN")).toBe("从未")
  })

  it("uses the Chinese relative-time suffix in zh-CN", () => {
    expect(formatRelative("2026-12-02T09:00:00", "zh-CN")).toBe("3 小时前")
  })

  it('uses the date-fns "ago" suffix in English', () => {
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
  ])("%i bytes → %s", (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected)
  })
})

describe("getValidity (document validity)", () => {
  const today = new Date("2026-12-02T00:00:00")

  it("is permanent without an expiry date", () => {
    expect(getValidity(null, today)).toEqual({ state: "permanent", daysLeft: null })
  })

  it("is expired after the expiry date", () => {
    expect(getValidity("2026-12-01", today)).toEqual({ state: "expired", daysLeft: -1 })
  })

  it("is expiring, not expired, on the expiry date", () => {
    expect(getValidity("2026-12-02", today)).toEqual({ state: "expiring", daysLeft: 0 })
  })

  it(`is expiring within ${EXPIRY_WARNING_DAYS} days and valid one day later`, () => {
    const atLimit = new Date(today)
    atLimit.setDate(atLimit.getDate() + EXPIRY_WARNING_DAYS)
    const beyond = new Date(today)
    beyond.setDate(beyond.getDate() + EXPIRY_WARNING_DAYS + 1)
    const iso = (d: Date) => d.toLocaleDateString("sv-SE")

    expect(getValidity(iso(atLimit), today).state).toBe("expiring")
    expect(getValidity(iso(beyond), today)).toEqual({ state: "valid", daysLeft: EXPIRY_WARNING_DAYS + 1 })
  })
})

describe("name display", () => {
  it("fullName joins surname and given names and trims", () => {
    expect(fullName({ surname: "SMITH", givenNames: "JOHN" })).toBe("SMITH JOHN")
    expect(fullName({ surname: "SMITH", givenNames: "" })).toBe("SMITH")
  })

  it("uses the last two characters of a Chinese name for the avatar", () => {
    expect(initials("欧阳娜娜")).toBe("娜娜")
    expect(initials("张三")).toBe("张三")
  })

  it("uses the initials of the first two words of a Latin name", () => {
    expect(initials("john ronald reuel tolkien")).toBe("JR")
    expect(initials("  smith ")).toBe("S")
  })
})

describe("mrzLine (first line of the passport MRZ)", () => {
  it("is always 44 characters, padded with <", () => {
    const line = mrzLine({ surname: "SMITH", givenNames: "JOHN" }, "GBR")
    expect(line).toBe("P<GBRSMITH<<JOHN" + "<".repeat(44 - 16))
    expect(line).toHaveLength(44)
  })

  it("strips accents and punctuation and turns spaces into <", () => {
    expect(mrzLine({ surname: "Müller-Lüdenscheidt", givenNames: "José María" }, "DEU")).toMatch(
      /^P<DEUMULLERLUDENSCHEIDT<<JOSE<MARIA<+$/
    )
  })

  it("truncates long names to 44 characters", () => {
    expect(mrzLine({ surname: "A".repeat(60), givenNames: "B" }, "UTO")).toHaveLength(44)
  })
})
