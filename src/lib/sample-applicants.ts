import { addDays, addYears, format } from "date-fns"

import type { MaritalStatus, Sex } from "@/types"

export type SampleApplicant = {
  surname: string
  givenNames: string
  nativeName: string
  sex: Sex
  dateOfBirth: string
  placeOfBirth: string
  nationality: string
  maritalStatus: MaritalStatus
  occupation: string
  phone: string
  email: string
  address: string
}

type Sample = SampleApplicant & { passportNumber: string; passportIssuingAuthority: string }

/**
 * 演示用的虚构申请人，供“一键填充示例”使用（内部新建档案页与门户申请向导）。
 * 均为虚构数据，与真实人物无关。
 */
const SAMPLES: Sample[] = [
  {
    surname: "IVANOVA",
    givenNames: "ANNA SERGEEVNA",
    nativeName: "Иванова Анна Сергеевна",
    sex: "F",
    dateOfBirth: "1991-04-17",
    placeOfBirth: "NOVOSIBIRSK",
    nationality: "RUS",
    passportNumber: "753918264",
    passportIssuingAuthority: "MVD 54001",
    maritalStatus: "married",
    occupation: "Software engineer",
    phone: "+7 913 555 0142",
    email: "anna.ivanova@example.com",
    address: "Unit 1204, 88 Harbour Road",
  },
  {
    surname: "SILVA",
    givenNames: "LUCAS GABRIEL",
    nativeName: "",
    sex: "M",
    dateOfBirth: "1987-11-02",
    placeOfBirth: "CURITIBA",
    nationality: "BRA",
    passportNumber: "FX482913",
    passportIssuingAuthority: "POLICIA FEDERAL",
    maritalStatus: "single",
    occupation: "Architect",
    phone: "+55 41 5555 0187",
    email: "lucas.silva@example.com",
    address: "Flat 3B, 12 Garden Street",
  },
  {
    surname: "HASSAN",
    givenNames: "OMAR",
    nativeName: "عمر حسن",
    sex: "M",
    dateOfBirth: "1979-06-25",
    placeOfBirth: "ALEXANDRIA",
    nationality: "EGY",
    passportNumber: "A27419385",
    passportIssuingAuthority: "PASSPORT DEPT CAIRO",
    maritalStatus: "married",
    occupation: "Civil engineer",
    phone: "+20 10 5555 0193",
    email: "omar.hassan@example.com",
    address: "Room 701, 5 Riverside Avenue",
  },
  {
    surname: "LINDQVIST",
    givenNames: "ELSA MARIA",
    nativeName: "",
    sex: "F",
    dateOfBirth: "1996-01-30",
    placeOfBirth: "GOTHENBURG",
    nationality: "SWE",
    passportNumber: "91846273",
    passportIssuingAuthority: "POLISEN GOTEBORG",
    maritalStatus: "single",
    occupation: "Graduate student",
    phone: "+46 70 555 0168",
    email: "elsa.lindqvist@example.com",
    address: "Block C, 220 University Road",
  },
  {
    surname: "NGUYEN",
    givenNames: "MINH ANH",
    nativeName: "Nguyễn Minh Anh",
    sex: "F",
    dateOfBirth: "1993-09-08",
    placeOfBirth: "DA NANG",
    nationality: "VNM",
    passportNumber: "C8372915",
    passportIssuingAuthority: "IMMIGRATION DEPT HANOI",
    maritalStatus: "divorced",
    occupation: "Pastry chef",
    phone: "+84 90 555 0121",
    email: "minh.anh.nguyen@example.com",
    address: "No. 46, 3rd Floor, Lotus Lane",
  },
]

let last = -1

/** 随机挑一位，且不与上一次重复，方便连续演示。 */
function pick(): Sample {
  let i = Math.floor(Math.random() * SAMPLES.length)
  if (i === last) i = (i + 1) % SAMPLES.length
  last = i
  return SAMPLES[i]
}

/** 只含个人信息的示例申请人 */
export function randomSampleApplicant(): SampleApplicant {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passportNumber, passportIssuingAuthority, ...person } = pick()
  return person
}

/** 含护照信息的示例申请人；护照日期按今天推算，签发于 3 年前、10 年有效，演示时总在有效期内 */
export function randomSampleApplicantWithPassport() {
  const { nationality, ...rest } = pick()
  const issued = addDays(addYears(new Date(), -3), -42)
  return {
    ...rest,
    nationality,
    passportIssuingCountry: nationality,
    passportIssueDate: format(issued, "yyyy-MM-dd"),
    passportExpiryDate: format(addYears(issued, 10), "yyyy-MM-dd"),
  }
}
