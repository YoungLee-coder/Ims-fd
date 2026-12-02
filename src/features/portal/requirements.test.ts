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

describe("APPLICATION_FLOWS configuration", () => {
  it.each(TYPES)('%s: type matches its key, documents are unique and end with an optional "other"', (type) => {
    const flow = APPLICATION_FLOWS[type]
    const keys = flow.documents.map((doc) => doc.key)
    expect(flow.type).toBe(type)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.at(-1)).toBe("other")
    expect(flow.documents.at(-1)?.required).toBe(false)
  })

  it.each(TYPES.filter((type) => APPLICATION_FLOWS[type].stay))("%s: stay-day range is valid", (type) => {
    const stay = APPLICATION_FLOWS[type].stay!
    expect(stay.min).toBeGreaterThanOrEqual(1)
    expect(stay.max).toBeGreaterThan(stay.min)
  })

  it("only permanent residence has no stay days, only travel documents accept an expired passport", () => {
    expect(TYPES.filter((type) => APPLICATION_FLOWS[type].stay === null)).toEqual(["permanent_residence"])
    expect(TYPES.filter((type) => APPLICATION_FLOWS[type].passport.allowExpired)).toEqual(["travel_document"])
  })

  it("residence permits start at 91 days (over 90 days in the country)", () => {
    expect(APPLICATION_FLOWS.residence_permit.stay?.min).toBe(91)
  })
})

describe("requiredDocuments", () => {
  it("visa requires passport, photo, itinerary, accommodation and funds; invitation and insurance are optional", () => {
    expect(requiredDocuments("visa").map((doc) => doc.key)).toEqual([
      "passport_bio",
      "photo",
      "itinerary",
      "accommodation",
      "financial_proof",
    ])
  })

  it("travel documents do not require the passport bio page (often lost)", () => {
    const keys = requiredDocuments("travel_document").map((doc) => doc.key)
    expect(keys).not.toContain("passport_bio")
    expect(keys).toEqual(["loss_report", "identity_proof", "photo"])
  })

  it("criminal record is required for permanent residence but optional for residence permits", () => {
    expect(requiredDocuments("permanent_residence").map((doc) => doc.key)).toContain("criminal_record")
    expect(requiredDocuments("residence_permit").map((doc) => doc.key)).not.toContain("criminal_record")
  })
})

describe("requirementOf", () => {
  it('prefers the backend requirement, then the local record, then "other"', () => {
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
  it('groups by checklist item and puts attachments outside the checklist under "other"', () => {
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

  it("lists required documents not yet uploaded", () => {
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

  it("returns an empty list when all required documents are uploaded", () => {
    const attachments = requiredDocuments("travel_document").map((doc) => makeAttachment({ requirement: doc.key }))
    expect(missingDocuments("travel_document", groupAttachments("travel_document", attachments))).toEqual([])
  })
})

describe("local attachment requirement records", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("returns an empty object when nothing is stored", () => {
    expect(readLocalRequirements("app-1")).toEqual({})
  })

  it("merges with existing records and keeps applications separate", () => {
    writeLocalRequirements("app-1", { a: "photo" })
    writeLocalRequirements("app-1", { b: "itinerary" })
    writeLocalRequirements("app-2", { c: "other" })
    expect(readLocalRequirements("app-1")).toEqual({ a: "photo", b: "itinerary" })
    expect(readLocalRequirements("app-2")).toEqual({ c: "other" })
  })

  it("returns an empty object instead of throwing on corrupted storage", () => {
    localStorage.setItem("ims_portal_requirements:app-1", "{not json")
    expect(readLocalRequirements("app-1")).toEqual({})
  })
})
