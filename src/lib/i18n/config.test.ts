import { describe, expect, it } from "vitest"

import { DEFAULT_LOCALE, LOCALES, isLocale, negotiateLocale } from "@/lib/i18n/config"

describe("isLocale", () => {
  it.each(LOCALES)("%s is a supported locale", (locale) => {
    expect(isLocale(locale)).toBe(true)
  })

  it.each([null, undefined, "", "zh", "EN", "pt-BR"])("%s is not a supported locale", (value) => {
    expect(isLocale(value)).toBe(false)
  })
})

describe("negotiateLocale (pick a locale from Accept-Language)", () => {
  it("uses the default locale without a header", () => {
    expect(negotiateLocale(null)).toBe(DEFAULT_LOCALE)
    expect(negotiateLocale("")).toBe(DEFAULT_LOCALE)
  })

  it.each([
    ["zh-TW", "zh-TW"],
    ["zh-HK", "zh-TW"],
    ["zh-Hant-TW", "zh-TW"],
    ["zh-CN", "zh-CN"],
    ["zh", "zh-CN"],
    ["en-US,en;q=0.9", "en"],
    ["ja-JP", "ja"],
    ["ko-KR", "ko"],
    ["fr-CA", "fr"],
    ["de-AT", "de"],
    ["es-MX", "es"],
    ["ru", "ru"],
  ])("%s → %s", (header, expected) => {
    expect(negotiateLocale(header)).toBe(expected)
  })

  it("sorts by q weight, not by order", () => {
    expect(negotiateLocale("en;q=0.5,ja;q=0.9")).toBe("ja")
  })

  it("skips unsupported languages and takes the next supported one", () => {
    expect(negotiateLocale("pt-BR,it;q=0.9,de;q=0.8")).toBe("de")
  })

  it("uses the default locale when nothing is supported", () => {
    expect(negotiateLocale("pt-BR,it;q=0.9")).toBe(DEFAULT_LOCALE)
  })
})
