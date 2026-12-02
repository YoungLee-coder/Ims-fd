// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"

import {
  APPLICATION_FLOWS,
  groupAttachments,
  missingDocuments,
  readLocalRequirements,
  requiredDocuments,
  requirementOf,
  writeLocalRequirements,
} from "@/features/portal/requirements"
import { makeAttachment } from "@/test/fixtures"
import type { ApplicationType } from "@/types"

const TYPES = Object.keys(APPLICATION_FLOWS) as ApplicationType[]

describe("APPLICATION_FLOWS 配置自检", () => {
  it.each(TYPES)("%s：type 字段与键一致，材料清单不重复且以“其他补充材料”收尾", (type) => {
    const flow = APPLICATION_FLOWS[type]
    const keys = flow.documents.map((doc) => doc.key)
    expect(flow.type).toBe(type)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.at(-1)).toBe("other")
    expect(flow.documents.at(-1)?.required).toBe(false)
  })

  it.each(TYPES.filter((type) => APPLICATION_FLOWS[type].stay))("%s：停留天数范围合法", (type) => {
    const stay = APPLICATION_FLOWS[type].stay!
    expect(stay.min).toBeGreaterThanOrEqual(1)
    expect(stay.max).toBeGreaterThan(stay.min)
  })

  it("只有永久居留不填停留天数，只有旅行证件允许原护照过期", () => {
    expect(TYPES.filter((type) => APPLICATION_FLOWS[type].stay === null)).toEqual(["permanent_residence"])
    expect(TYPES.filter((type) => APPLICATION_FLOWS[type].passport.allowExpired)).toEqual(["travel_document"])
  })

  it("居留许可须在境内 90 天以上，起点是 91 天", () => {
    expect(APPLICATION_FLOWS.residence_permit.stay?.min).toBe(91)
  })
})

describe("requiredDocuments", () => {
  it("签证必交护照、照片、行程、住宿和资金证明，邀请函与保险可选", () => {
    expect(requiredDocuments("visa").map((doc) => doc.key)).toEqual([
      "passport_bio",
      "photo",
      "itinerary",
      "accommodation",
      "financial_proof",
    ])
  })

  it("旅行证件不要求护照资料页（原护照多已遗失）", () => {
    const keys = requiredDocuments("travel_document").map((doc) => doc.key)
    expect(keys).not.toContain("passport_bio")
    expect(keys).toEqual(["loss_report", "identity_proof", "photo"])
  })

  it("永久居留要求无犯罪记录，居留许可则为可选", () => {
    expect(requiredDocuments("permanent_residence").map((doc) => doc.key)).toContain("criminal_record")
    expect(requiredDocuments("residence_permit").map((doc) => doc.key)).not.toContain("criminal_record")
  })
})

describe("requirementOf", () => {
  it("优先用后端返回的 requirement，其次本机记录，最后归入 other", () => {
    const withServer = makeAttachment({ id: "a", requirement: "photo" })
    const withLocal = makeAttachment({ id: "b" })
    const unknown = makeAttachment({ id: "c", requirement: null })
    const local = { a: "itinerary", b: "passport_bio" } as const

    expect(requirementOf(withServer, local)).toBe("photo")
    expect(requirementOf(withLocal, local)).toBe("passport_bio")
    expect(requirementOf(unknown, local)).toBe("other")
  })
})

describe("groupAttachments / missingDocuments", () => {
  it("按清单项分组，不在当前类型清单里的附件归入 other", () => {
    const passport = makeAttachment({ requirement: "passport_bio" })
    const photo1 = makeAttachment({ requirement: "photo" })
    const photo2 = makeAttachment({ requirement: "photo" })
    // health_check 不在签证清单里，比如申请人中途把类型从居留许可改成了签证
    const stray = makeAttachment({ requirement: "health_check" })

    const groups = groupAttachments("visa", [passport, photo1, photo2, stray])
    expect(groups.get("passport_bio")).toEqual([passport])
    expect(groups.get("photo")).toEqual([photo1, photo2])
    expect(groups.get("other")).toEqual([stray])
    expect(groups.has("health_check")).toBe(false)
  })

  it("列出还没上传的必交材料", () => {
    const groups = groupAttachments("visa", [
      makeAttachment({ requirement: "passport_bio" }),
      makeAttachment({ requirement: "photo" }),
      makeAttachment({ requirement: "invitation" }),
    ])
    expect(missingDocuments("visa", groups).map((doc) => doc.key)).toEqual([
      "itinerary",
      "accommodation",
      "financial_proof",
    ])
  })

  it("必交材料齐全时返回空数组", () => {
    const attachments = requiredDocuments("travel_document").map((doc) => makeAttachment({ requirement: doc.key }))
    expect(missingDocuments("travel_document", groupAttachments("travel_document", attachments))).toEqual([])
  })
})

describe("本机记录的附件归属", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("没有记录时返回空对象", () => {
    expect(readLocalRequirements("app-1")).toEqual({})
  })

  it("写入会与已有记录合并，并按申请隔离", () => {
    writeLocalRequirements("app-1", { a: "photo" })
    writeLocalRequirements("app-1", { b: "itinerary" })
    writeLocalRequirements("app-2", { c: "other" })
    expect(readLocalRequirements("app-1")).toEqual({ a: "photo", b: "itinerary" })
    expect(readLocalRequirements("app-2")).toEqual({ c: "other" })
  })

  it("存储内容损坏时不抛错，返回空对象", () => {
    localStorage.setItem("ims_portal_requirements:app-1", "{not json")
    expect(readLocalRequirements("app-1")).toEqual({})
  })
})
