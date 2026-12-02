import { describe, expect, it } from "vitest"

import { DEFAULT_LOCALE, LOCALES, isLocale, negotiateLocale } from "@/lib/i18n/config"

describe("isLocale", () => {
  it.each(LOCALES)("%s 是支持的语言", (locale) => {
    expect(isLocale(locale)).toBe(true)
  })

  it.each([null, undefined, "", "zh", "EN", "pt-BR"])("%s 不是支持的语言", (value) => {
    expect(isLocale(value)).toBe(false)
  })
})

describe("negotiateLocale（按 Accept-Language 选语言）", () => {
  it("没有请求头时用默认语言", () => {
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

  it("按 q 权重排序，而不是按出现顺序", () => {
    expect(negotiateLocale("en;q=0.5,ja;q=0.9")).toBe("ja")
  })

  it("跳过不支持的语言，取下一个支持的", () => {
    expect(negotiateLocale("pt-BR,it;q=0.9,de;q=0.8")).toBe("de")
  })

  it("全都不支持时用默认语言", () => {
    expect(negotiateLocale("pt-BR,it;q=0.9")).toBe(DEFAULT_LOCALE)
  })
})
