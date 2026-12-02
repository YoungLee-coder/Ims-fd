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
  it("accepts PDF, PNG and JPG/JPEG with case-insensitive extensions", async () => {
    const files = [file("a.pdf", PDF), file("b.PNG", PNG), file("c.jpg", JPG), file("d.Jpeg", JPG)]
    const result = await checkUploads(files)
    expect(result.accepted.map((f) => f.name)).toEqual(["a.pdf", "b.PNG", "c.jpg", "d.Jpeg"])
    expect(result.rejected).toEqual([])
    expect(result.overLimit).toBe(false)
  })

  it.each(["a.exe", "a.docx", "a.gif", "noext", "a.pdf.zip"])("rejects unsupported format: %s", async (name) => {
    const result = await checkUploads([file(name, PDF)])
    expect(result.rejected).toEqual([{ name, reason: "format" }])
  })

  it("rejects files whose header does not match the extension", async () => {
    const result = await checkUploads([file("fake.pdf", PNG), file("fake.png", JPG)])
    expect(result.rejected).toEqual([
      { name: "fake.pdf", reason: "signature" },
      { name: "fake.png", reason: "signature" },
    ])
  })

  it("rejects empty files", async () => {
    const result = await checkUploads([new File([], "empty.pdf")])
    expect(result.rejected).toEqual([{ name: "empty.pdf", reason: "empty" }])
  })

  it("allows exactly 10 MB but not one byte more", async () => {
    const result = await checkUploads([
      sizedFile("ok.pdf", PDF, ATTACHMENT_MAX_BYTES),
      sizedFile("big.pdf", PDF, ATTACHMENT_MAX_BYTES + 1),
    ])
    expect(result.accepted.map((f) => f.name)).toEqual(["ok.pdf"])
    expect(result.rejected).toEqual([{ name: "big.pdf", reason: "size" }])
  })

  it("rejects duplicate names (case-insensitive) in the batch or already uploaded", async () => {
    const result = await checkUploads([file("Passport.pdf", PDF), file("passport.PDF", PDF)], {
      existingNames: ["photo.jpg"],
    })
    expect(result.accepted.map((f) => f.name)).toEqual(["Passport.pdf"])
    expect(result.rejected).toEqual([{ name: "passport.PDF", reason: "duplicate" }])

    const again = await checkUploads([file("PHOTO.jpg", JPG)], { existingNames: ["photo.jpg"] })
    expect(again.rejected).toEqual([{ name: "PHOTO.jpg", reason: "duplicate" }])
  })

  it("flags overLimit when the total exceeds the maximum count", async () => {
    const existing = ["1.pdf", "2.pdf"]
    expect((await checkUploads([file("3.pdf", PDF)], { existingNames: existing, maxCount: 3 })).overLimit).toBe(
      false
    )
    expect(
      (await checkUploads([file("3.pdf", PDF), file("4.pdf", PDF)], { existingNames: existing, maxCount: 3 }))
        .overLimit
    ).toBe(true)
  })

  it("does not count rejected files toward the limit", async () => {
    const result = await checkUploads([file("ok.pdf", PDF), file("bad.exe", PDF)], { maxCount: 1 })
    expect(result.overLimit).toBe(false)
  })
})

describe("describeUploadCheck", () => {
  const t = createT("zh-CN")

  it("returns null when there is nothing to report", () => {
    expect(describeUploadCheck(t, { accepted: [], rejected: [], overLimit: false })).toBeNull()
  })

  it("reports the count limit first", () => {
    expect(
      describeUploadCheck(t, { accepted: [], rejected: [{ name: "a.exe", reason: "format" }], overLimit: true }, 5)
    ).toBe("最多上传 5 份材料")
  })

  it("lists each rejected file with its reason", () => {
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

  it("translates the message into the current locale", () => {
    const message = describeUploadCheck(createT("en"), {
      accepted: [],
      rejected: [{ name: "a.exe", reason: "format" }],
      overLimit: false,
    })
    expect(message).toContain("a.exe")
    expect(message).not.toMatch(/[一-鿿]/)
  })
})
