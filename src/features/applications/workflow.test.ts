import { describe, expect, it } from "vitest"

import {
  NOTE_REQUIRED_ACTIONS,
  currentLevel,
  firstReviewer,
  isMultiLevel,
  progressStage,
  stoppedStage,
  workflowStep,
} from "@/features/applications/workflow"
import { makeApplication, makeApproval } from "@/test/fixtures"

describe("isMultiLevel", () => {
  it("enables multi-level approval when the backend returns approvals", () => {
    expect(isMultiLevel(makeApplication({ approvals: [] }))).toBe(true)
  })

  it("falls back to single-level approval when approvals are missing (legacy backend)", () => {
    expect(isMultiLevel(makeApplication())).toBe(false)
  })
})

describe("currentLevel", () => {
  it("has no approval level unless the application is under review", () => {
    expect(currentLevel(makeApplication({ status: "submitted", approvalLevel: "final_review" }))).toBeNull()
  })

  it("defaults to first review when under review without a level", () => {
    expect(currentLevel(makeApplication({ status: "under_review" }))).toBe("first_review")
  })

  it("returns the level given by the backend while under review", () => {
    expect(currentLevel(makeApplication({ status: "under_review", approvalLevel: "final_review" }))).toBe(
      "final_review"
    )
  })
})

describe("workflowStep: multi-level approval", () => {
  it.each(["submitted", "supplement_required"] as const)("%s can only start review and needs the review permission", (status) => {
    expect(workflowStep(makeApplication({ status, approvals: [] }))).toEqual({
      level: null,
      actions: ["start_review"],
      permission: "application.review",
    })
  })

  it("first review can pass, request supplements or reject, but cannot give final approval", () => {
    const step = workflowStep(
      makeApplication({ status: "under_review", approvalLevel: "first_review", approvals: [] })
    )
    expect(step.level).toBe("first_review")
    expect(step.permission).toBe("application.review")
    expect(step.actions).toEqual(["pass_first_review", "request_supplement", "reject"])
    expect(step.actions).not.toContain("approve")
  })

  it("final review needs the approve permission and can approve or return to first review", () => {
    const step = workflowStep(
      makeApplication({ status: "under_review", approvalLevel: "final_review", approvals: [] })
    )
    expect(step.level).toBe("final_review")
    expect(step.permission).toBe("application.approve")
    expect(step.actions).toEqual(["approve", "return_to_first_review", "request_supplement", "reject"])
  })

  it.each(["draft", "approved", "rejected", "withdrawn"] as const)("%s has no approval actions", (status) => {
    expect(workflowStep(makeApplication({ status, approvals: [] })).actions).toEqual([])
  })
})

describe("workflowStep: legacy single-level approval", () => {
  it("uses applicant.update and can approve directly while under review", () => {
    const step = workflowStep(makeApplication({ status: "under_review" }))
    expect(step).toEqual({
      level: null,
      actions: ["approve", "request_supplement", "reject"],
      permission: "applicant.update",
    })
  })

  it("can only start review when submitted", () => {
    expect(workflowStep(makeApplication({ status: "submitted" })).actions).toEqual(["start_review"])
  })

  it("has no actions once closed", () => {
    expect(workflowStep(makeApplication({ status: "approved" })).actions).toEqual([])
  })
})

describe("NOTE_REQUIRED_ACTIONS", () => {
  it("requires a note for supplement, reject and return, but not for approvals", () => {
    expect([...NOTE_REQUIRED_ACTIONS].sort()).toEqual(["reject", "request_supplement", "return_to_first_review"])
    expect(NOTE_REQUIRED_ACTIONS.has("approve")).toBe(false)
    expect(NOTE_REQUIRED_ACTIONS.has("pass_first_review")).toBe(false)
  })
})

describe("firstReviewer (dual review)", () => {
  it("returns null without a first-review pass", () => {
    expect(firstReviewer(makeApplication({ approvals: [] }))).toBeNull()
    expect(firstReviewer(makeApplication())).toBeNull()
  })

  it("returns the reviewer who passed first review", () => {
    const application = makeApplication({
      approvals: [
        makeApproval({ level: null, action: "start_review", actorId: "s0", actorName: "受理员" }),
        makeApproval({ action: "pass_first_review", actorId: "s1", actorName: "张三" }),
      ],
    })
    expect(firstReviewer(application)).toEqual({ id: "s1", name: "张三" })
  })

  it("uses the latest first reviewer after a return to first review", () => {
    const application = makeApplication({
      approvals: [
        makeApproval({ action: "pass_first_review", actorId: "s1", actorName: "张三" }),
        makeApproval({ level: "final_review", action: "return_to_first_review", actorId: "s9", actorName: "终审员" }),
        makeApproval({ action: "pass_first_review", actorId: "s2", actorName: "李四" }),
      ],
    })
    expect(firstReviewer(application)).toEqual({ id: "s2", name: "李四" })
  })

  it("does not reorder the original approvals array", () => {
    const approvals = [
      makeApproval({ actorId: "s1" }),
      makeApproval({ actorId: "s2" }),
    ]
    firstReviewer(makeApplication({ approvals }))
    expect(approvals.map((a) => a.actorId)).toEqual(["s1", "s2"])
  })
})

describe("progressStage", () => {
  it.each([
    ["draft", undefined, "intake"],
    ["submitted", undefined, "intake"],
    ["supplement_required", undefined, "intake"],
    ["under_review", undefined, "first_review"],
    ["under_review", "first_review", "first_review"],
    ["under_review", "final_review", "final_review"],
    ["approved", undefined, "done"],
    ["rejected", undefined, "done"],
    ["withdrawn", undefined, "done"],
  ] as const)("%s (level %s) → %s", (status, approvalLevel, expected) => {
    expect(progressStage(makeApplication({ status, approvalLevel }))).toBe(expected)
  })
})

describe("stoppedStage", () => {
  it("a withdrawn application stops at intake", () => {
    expect(stoppedStage(makeApplication({ status: "withdrawn" }))).toBe("intake")
  })

  it.each(["approved", "under_review", "submitted"] as const)("%s is not a terminal status and returns null", (status) => {
    expect(stoppedStage(makeApplication({ status }))).toBeNull()
  })

  it("a rejection stops at the level recorded on the reject approval", () => {
    const application = makeApplication({
      status: "rejected",
      approvals: [makeApproval({ level: "final_review", action: "reject" })],
    })
    expect(stoppedStage(application)).toBe("final_review")
  })

  it("stops at first review when rejected after review without a reject record", () => {
    const application = makeApplication({
      status: "rejected",
      timeline: [
        { status: "submitted", note: "", at: "2026-12-01T08:00:00Z", actor: null },
        { status: "under_review", note: "", at: "2026-12-01T09:00:00Z", actor: "张三" },
        { status: "rejected", note: "材料不实", at: "2026-12-01T10:00:00Z", actor: "张三" },
      ],
    })
    expect(stoppedStage(application)).toBe("first_review")
  })

  it("stops at intake when rejected without a record or any review", () => {
    const application = makeApplication({
      status: "rejected",
      timeline: [{ status: "submitted", note: "", at: "2026-12-01T08:00:00Z", actor: null }],
    })
    expect(stoppedStage(application)).toBe("intake")
  })
})
