import { afterEach, describe, expect, it, vi } from "vitest"

import { createT, hasMessage, translate, translateApiMessage } from "@/lib/i18n/translate"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("translate", () => {
  it("简体中文以原文为 key，只替换变量", () => {
    expect(translate("zh-CN", "最多上传 {n} 份材料", { n: 5 })).toBe("最多上传 5 份材料")
  })

  it("未提供的变量保留占位符", () => {
    expect(translate("zh-CN", "{a} 和 {b}", { a: 1 })).toBe("1 和 {b}")
  })

  it("其他语言查本语言词典并替换变量", () => {
    const text = translate("en", "{name}：格式不支持", { name: "a.exe" })
    expect(text).toContain("a.exe")
    expect(text).not.toMatch(/[一-鿿]/)
  })

  it("缺少译文时返回空串并在开发环境报错，不回退成简体中文", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    expect(translate("en", "这句话不存在于词典里")).toBe("")
    expect(error).toHaveBeenCalledOnce()
  })
})

describe("hasMessage", () => {
  it("简体中文始终存在", () => {
    expect(hasMessage("zh-CN", "随便什么")).toBe(true)
  })

  it("其他语言按词典判断", () => {
    expect(hasMessage("en", "请输入用户名")).toBe(true)
    expect(hasMessage("en", "这句话不存在于词典里")).toBe(false)
  })
})

describe("translateApiMessage（后端返回的提示）", () => {
  it("已知文案正常翻译", () => {
    expect(translateApiMessage("en", "请输入用户名")).toBe(translate("en", "请输入用户名"))
  })

  it("非中文界面遇到未收录的中文，显示通用错误而不是混入简体", () => {
    const message = translateApiMessage("ja", "后端新加的一句提示")
    expect(message).toBe(translate("ja", "发生未知错误，请稍后重试。"))
    expect(message).not.toBe("")
  })

  it("未收录的英文原样展示", () => {
    expect(translateApiMessage("fr", "Network error")).toBe("Network error")
  })

  it("简体中文界面原样展示", () => {
    expect(translateApiMessage("zh-CN", "后端新加的一句提示")).toBe("后端新加的一句提示")
  })
})

describe("createT", () => {
  it("绑定语言后的翻译函数", () => {
    expect(createT("zh-CN")("你好 {x}", { x: "世界" })).toBe("你好 世界")
  })
})
