import { describe, expect, it } from "vitest"

import { ATTACHMENT_MAX_BYTES } from "@/lib/constants"
import { createT } from "@/lib/i18n/translate"
import { checkUploads, describeUploadCheck } from "@/lib/upload"

const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPG = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]

function file(name: string, head: number[], size = head.length) {
  const bytes = new Uint8Array(size)
  bytes.set(head.slice(0, size))
  return new File([bytes], name)
}

/** 只伪造 size，避免真的分配 10 MB 内存 */
function sizedFile(name: string, head: number[], size: number) {
  const f = file(name, head)
  Object.defineProperty(f, "size", { value: size })
  return f
}

describe("checkUploads", () => {
  it("接受 PDF、PNG、JPG/JPEG，扩展名大小写不敏感", async () => {
    const files = [file("a.pdf", PDF), file("b.PNG", PNG), file("c.jpg", JPG), file("d.Jpeg", JPG)]
    const result = await checkUploads(files)
    expect(result.accepted.map((f) => f.name)).toEqual(["a.pdf", "b.PNG", "c.jpg", "d.Jpeg"])
    expect(result.rejected).toEqual([])
    expect(result.overLimit).toBe(false)
  })

  it.each(["a.exe", "a.docx", "a.gif", "noext", "a.pdf.zip"])("不支持的格式被拒绝：%s", async (name) => {
    const result = await checkUploads([file(name, PDF)])
    expect(result.rejected).toEqual([{ name, reason: "format" }])
  })

  it("扩展名改成 .pdf 但文件头不是 PDF，判为内容与扩展名不符", async () => {
    const result = await checkUploads([file("fake.pdf", PNG), file("fake.png", JPG)])
    expect(result.rejected).toEqual([
      { name: "fake.pdf", reason: "signature" },
      { name: "fake.png", reason: "signature" },
    ])
  })

  it("空文件被拒绝", async () => {
    const result = await checkUploads([new File([], "empty.pdf")])
    expect(result.rejected).toEqual([{ name: "empty.pdf", reason: "empty" }])
  })

  it("10 MB 是上限：正好 10 MB 可以，多 1 字节不行", async () => {
    const result = await checkUploads([
      sizedFile("ok.pdf", PDF, ATTACHMENT_MAX_BYTES),
      sizedFile("big.pdf", PDF, ATTACHMENT_MAX_BYTES + 1),
    ])
    expect(result.accepted.map((f) => f.name)).toEqual(["ok.pdf"])
    expect(result.rejected).toEqual([{ name: "big.pdf", reason: "size" }])
  })

  it("与已有文件或本批文件同名（忽略大小写）判为重复", async () => {
    const result = await checkUploads([file("Passport.pdf", PDF), file("passport.PDF", PDF)], {
      existingNames: ["photo.jpg"],
    })
    expect(result.accepted.map((f) => f.name)).toEqual(["Passport.pdf"])
    expect(result.rejected).toEqual([{ name: "passport.PDF", reason: "duplicate" }])

    const again = await checkUploads([file("PHOTO.jpg", JPG)], { existingNames: ["photo.jpg"] })
    expect(again.rejected).toEqual([{ name: "PHOTO.jpg", reason: "duplicate" }])
  })

  it("加上已有文件超过份数上限时标记 overLimit", async () => {
    const existing = ["1.pdf", "2.pdf"]
    expect((await checkUploads([file("3.pdf", PDF)], { existingNames: existing, maxCount: 3 })).overLimit).toBe(
      false
    )
    expect(
      (await checkUploads([file("3.pdf", PDF), file("4.pdf", PDF)], { existingNames: existing, maxCount: 3 }))
        .overLimit
    ).toBe(true)
  })

  it("被拒绝的文件不计入份数", async () => {
    const result = await checkUploads([file("ok.pdf", PDF), file("bad.exe", PDF)], { maxCount: 1 })
    expect(result.overLimit).toBe(false)
  })
})

describe("describeUploadCheck", () => {
  const t = createT("zh-CN")

  it("没有问题时返回 null", () => {
    expect(describeUploadCheck(t, { accepted: [], rejected: [], overLimit: false })).toBeNull()
  })

  it("超过份数时优先提示份数", () => {
    expect(
      describeUploadCheck(t, { accepted: [], rejected: [{ name: "a.exe", reason: "format" }], overLimit: true }, 5)
    ).toBe("最多上传 5 份材料")
  })

  it("逐个列出被拒绝的文件和原因", () => {
    expect(
      describeUploadCheck(t, {
        accepted: [],
        rejected: [
          { name: "a.exe", reason: "format" },
          { name: "b.pdf", reason: "signature" },
        ],
        overLimit: false,
      })
    ).toBe("a.exe：格式不支持；b.pdf：文件内容与扩展名不符")
  })

  it("切换语言后提示也随之翻译", () => {
    const message = describeUploadCheck(createT("en"), {
      accepted: [],
      rejected: [{ name: "a.exe", reason: "format" }],
      overLimit: false,
    })
    expect(message).toContain("a.exe")
    expect(message).not.toMatch(/[一-鿿]/)
  })
})
