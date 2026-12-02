// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import { downloadCsv } from "@/lib/csv"

/** 拦截下载，返回实际写进文件的文本和文件名 */
async function captureDownload(run: () => void) {
  let blob: Blob | undefined
  URL.createObjectURL = vi.fn((value: Blob) => {
    blob = value
    return "blob:test"
  })
  URL.revokeObjectURL = vi.fn()
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    captured.filename = this.download
  })
  const captured: { filename?: string; text?: string; type?: string } = {}
  run()
  click.mockRestore()
  // Blob.text() 会去掉开头的 BOM，这里按原始字节解码才能检查 BOM 是否写入
  captured.text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await blob!.arrayBuffer())
  captured.type = blob!.type
  return captured
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("downloadCsv", () => {
  it("writes a BOM and CRLF, sets filename and MIME, and revokes the object URL", async () => {
    const result = await captureDownload(() =>
      downloadCsv(
        [
          ["编号", "姓名"],
          [1, "张三"],
        ],
        "report.csv"
      )
    )
    expect(result.filename).toBe("report.csv")
    expect(result.type).toBe("text/csv;charset=utf-8")
    expect(result.text).toBe("﻿编号,姓名\r\n1,张三")
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test")
  })

  it("quotes and escapes commas, quotes and newlines, and writes empty values as blank", async () => {
    const result = await captureDownload(() =>
      downloadCsv([['a,b', 'say "hi"', "line1\nline2", null, undefined, 0]], "x.csv")
    )
    expect(result.text).toBe('﻿"a,b","say ""hi""","line1\nline2",,,0')
  })
})
