import { afterEach, describe, expect, it, vi } from "vitest"

import { createT, hasMessage, translate, translateApiMessage } from "@/lib/i18n/translate"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("translate", () => {
  it("Simplified Chinese uses the source text as the key and only fills variables", () => {
    expect(translate("zh-CN", "最多上传 {n} 份材料", { n: 5 })).toBe("最多上传 5 份材料")
  })

  it("keeps placeholders for missing variables", () => {
    expect(translate("zh-CN", "{a} 和 {b}", { a: 1 })).toBe("1 和 {b}")
  })

  it("other locales look up their own dictionary and fill variables", () => {
    const text = translate("en", "{name}：格式不支持", { name: "a.exe" })
    expect(text).toContain("a.exe")
    expect(text).not.toMatch(/[一-鿿]/)
  })

  it("returns an empty string and logs in development when a translation is missing, without falling back to Chinese", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    expect(translate("en", "这句话不存在于词典里")).toBe("")
    expect(error).toHaveBeenCalledOnce()
  })
})

describe("hasMessage", () => {
  it("is always true for Simplified Chinese", () => {
    expect(hasMessage("zh-CN", "随便什么")).toBe(true)
  })

  it("checks the dictionary for other locales", () => {
    expect(hasMessage("en", "请输入用户名")).toBe(true)
    expect(hasMessage("en", "这句话不存在于词典里")).toBe(false)
  })
})

describe("translateApiMessage (messages from the backend)", () => {
  it("translates known messages", () => {
    expect(translateApiMessage("en", "请输入用户名")).toBe(translate("en", "请输入用户名"))
  })

  it("shows a generic error for unknown Chinese text in non-Chinese locales", () => {
    const message = translateApiMessage("ja", "后端新加的一句提示")
    expect(message).toBe(translate("ja", "发生未知错误，请稍后重试。"))
    expect(message).not.toBe("")
  })

  it("shows unknown English text as is", () => {
    expect(translateApiMessage("fr", "Network error")).toBe("Network error")
  })

  it("shows the message as is in Simplified Chinese", () => {
    expect(translateApiMessage("zh-CN", "后端新加的一句提示")).toBe("后端新加的一句提示")
  })
})

describe("createT", () => {
  it("returns a translator bound to a locale", () => {
    expect(createT("zh-CN")("你好 {x}", { x: "世界" })).toBe("你好 世界")
  })
})
