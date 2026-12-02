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
  it("后端返回 approvals 时启用多级审批", () => {
    expect(isMultiLevel(makeApplication({ approvals: [] }))).toBe(true)
  })

  it("旧版后端不返回 approvals 时按单级审批处理", () => {
    expect(isMultiLevel(makeApplication())).toBe(false)
  })
})

describe("currentLevel", () => {
  it("非审核中的申请没有审批层级", () => {
    expect(currentLevel(makeApplication({ status: "submitted", approvalLevel: "final_review" }))).toBeNull()
  })

  it("审核中但后端未给层级时默认为初审", () => {
    expect(currentLevel(makeApplication({ status: "under_review" }))).toBe("first_review")
  })

  it("审核中时返回后端给出的层级", () => {
    expect(currentLevel(makeApplication({ status: "under_review", approvalLevel: "final_review" }))).toBe(
      "final_review"
    )
  })
})

describe("workflowStep：多级审批", () => {
  it.each(["submitted", "supplement_required"] as const)("%s 状态只能开始审核，需要初审权限", (status) => {
    expect(workflowStep(makeApplication({ status, approvals: [] }))).toEqual({
      level: null,
      actions: ["start_review"],
      permission: "application.review",
    })
  })

  it("初审阶段可以初审通过、要求补件或驳回，但不能直接终审通过", () => {
    const step = workflowStep(
      makeApplication({ status: "under_review", approvalLevel: "first_review", approvals: [] })
    )
    expect(step.level).toBe("first_review")
    expect(step.permission).toBe("application.review")
    expect(step.actions).toEqual(["pass_first_review", "request_supplement", "reject"])
    expect(step.actions).not.toContain("approve")
  })

  it("终审阶段需要终审权限，可以通过或退回初审", () => {
    const step = workflowStep(
      makeApplication({ status: "under_review", approvalLevel: "final_review", approvals: [] })
    )
    expect(step.level).toBe("final_review")
    expect(step.permission).toBe("application.approve")
    expect(step.actions).toEqual(["approve", "return_to_first_review", "request_supplement", "reject"])
  })

  it.each(["draft", "approved", "rejected", "withdrawn"] as const)("%s 状态没有可执行的审批动作", (status) => {
    expect(workflowStep(makeApplication({ status, approvals: [] })).actions).toEqual([])
  })
})

describe("workflowStep：旧版单级审批", () => {
  it("统一使用 applicant.update 权限，审核中可以直接通过", () => {
    const step = workflowStep(makeApplication({ status: "under_review" }))
    expect(step).toEqual({
      level: null,
      actions: ["approve", "request_supplement", "reject"],
      permission: "applicant.update",
    })
  })

  it("待受理时只能开始审核", () => {
    expect(workflowStep(makeApplication({ status: "submitted" })).actions).toEqual(["start_review"])
  })

  it("已办结时没有动作", () => {
    expect(workflowStep(makeApplication({ status: "approved" })).actions).toEqual([])
  })
})

describe("NOTE_REQUIRED_ACTIONS", () => {
  it("补件、驳回、退回初审必须填写意见，通过类动作不强制", () => {
    expect([...NOTE_REQUIRED_ACTIONS].sort()).toEqual(["reject", "request_supplement", "return_to_first_review"])
    expect(NOTE_REQUIRED_ACTIONS.has("approve")).toBe(false)
    expect(NOTE_REQUIRED_ACTIONS.has("pass_first_review")).toBe(false)
  })
})

describe("firstReviewer（双人复核）", () => {
  it("没有初审通过记录时返回 null", () => {
    expect(firstReviewer(makeApplication({ approvals: [] }))).toBeNull()
    expect(firstReviewer(makeApplication())).toBeNull()
  })

  it("返回初审通过的审批人", () => {
    const application = makeApplication({
      approvals: [
        makeApproval({ level: null, action: "start_review", actorId: "s0", actorName: "受理员" }),
        makeApproval({ action: "pass_first_review", actorId: "s1", actorName: "张三" }),
      ],
    })
    expect(firstReviewer(application)).toEqual({ id: "s1", name: "张三" })
  })

  it("退回初审后重新初审，以最近一次初审人为准", () => {
    const application = makeApplication({
      approvals: [
        makeApproval({ action: "pass_first_review", actorId: "s1", actorName: "张三" }),
        makeApproval({ level: "final_review", action: "return_to_first_review", actorId: "s9", actorName: "终审员" }),
        makeApproval({ action: "pass_first_review", actorId: "s2", actorName: "李四" }),
      ],
    })
    expect(firstReviewer(application)).toEqual({ id: "s2", name: "李四" })
  })

  it("不会改动原 approvals 数组的顺序", () => {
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
  ] as const)("%s（层级 %s）→ %s", (status, approvalLevel, expected) => {
    expect(progressStage(makeApplication({ status, approvalLevel }))).toBe(expected)
  })
})

describe("stoppedStage", () => {
  it("撤回的申请停在受理", () => {
    expect(stoppedStage(makeApplication({ status: "withdrawn" }))).toBe("intake")
  })

  it.each(["approved", "under_review", "submitted"] as const)("%s 不是终止状态，返回 null", (status) => {
    expect(stoppedStage(makeApplication({ status }))).toBeNull()
  })

  it("驳回时按驳回记录的审批层级定位", () => {
    const application = makeApplication({
      status: "rejected",
      approvals: [makeApproval({ level: "final_review", action: "reject" })],
    })
    expect(stoppedStage(application)).toBe("final_review")
  })

  it("没有驳回记录但进过审核，停在初审", () => {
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

  it("没有驳回记录也没进过审核，停在受理", () => {
    const application = makeApplication({
      status: "rejected",
      timeline: [{ status: "submitted", note: "", at: "2026-12-01T08:00:00Z", actor: null }],
    })
    expect(stoppedStage(application)).toBe("intake")
  })
})
