import type { Application, ApprovalRecord, Attachment } from "@/types"

/** 构造一份字段齐全的申请，测试里只覆盖关心的字段。 */
export function makeApplication(overrides: Partial<Application> = {}): Application {
  return {
    id: "app-1",
    applicationNo: "IMS-2026-0001",
    accountId: "acc-1",
    type: "visa",
    status: "submitted",
    purpose: "应邀赴境内洽谈合作，停留两周。",
    intendedArrivalDate: "2027-01-10",
    intendedStayDays: 14,
    surname: "SMITH",
    givenNames: "JOHN",
    nativeName: "",
    sex: "M",
    dateOfBirth: "1990-05-01",
    placeOfBirth: "London",
    nationality: "GBR",
    maritalStatus: "single",
    occupation: "Engineer",
    address: "",
    phone: "+44 20 7946 0000",
    email: "john@example.com",
    passportNumber: "123456789",
    passportIssuingCountry: "GBR",
    passportIssuingAuthority: "HMPO",
    passportIssueDate: "2020-01-01",
    passportExpiryDate: "2030-01-01",
    attachments: [],
    reviewNote: "",
    fileNo: null,
    timeline: [],
    submittedAt: "2026-12-01T08:00:00Z",
    createdAt: "2026-12-01T07:00:00Z",
    updatedAt: "2026-12-01T08:00:00Z",
    ...overrides,
  }
}

let seq = 0

export function makeApproval(overrides: Partial<ApprovalRecord> = {}): ApprovalRecord {
  seq += 1
  return {
    id: `apr-${seq}`,
    level: "first_review",
    action: "pass_first_review",
    note: "",
    actorId: "staff-1",
    actorName: "张三",
    at: "2026-12-01T09:00:00Z",
    ...overrides,
  }
}

export function makeAttachment(overrides: Partial<Attachment> = {}): Attachment {
  seq += 1
  return {
    id: `att-${seq}`,
    fileName: `file-${seq}.pdf`,
    mimeType: "application/pdf",
    size: 1024,
    url: `https://files.example/att-${seq}`,
    uploadedAt: "2026-12-01T08:30:00Z",
    ...overrides,
  }
}
