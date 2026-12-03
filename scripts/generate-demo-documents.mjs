// 生成门户“一键填充示例”用的演示材料：每个必交材料一份 PDF，外加一张证件照 PNG。
// 内容全部虚构，带 SAMPLE 水印，不对应任何真实人物或证件。
// 用法：node scripts/generate-demo-documents.mjs（输出到 public/demo-documents/）
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { deflateSync } from "node:zlib"

const OUT = new URL("../public/demo-documents/", import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

const HOLDER = "SPECIMEN, SAMPLE"
const ISSUER = "Utopia (UTO) - fictional country code used in ICAO specimens"

/** key 与 src/features/portal/requirements.ts 的材料清单一致 */
const DOCUMENTS = {
  passport_bio: {
    title: "Passport - Personal Data Page",
    lines: [
      ["Type / Code", "P / UTO"],
      ["Passport No.", "S00000000"],
      ["Surname", "SPECIMEN"],
      ["Given names", "SAMPLE"],
      ["Nationality", "UTOPIAN"],
      ["Date of birth", "01 JAN 1990"],
      ["Date of issue", "01 JAN 2024"],
      ["Date of expiry", "01 JAN 2034"],
    ],
    mrz: ["P<UTOSPECIMEN<<SAMPLE<<<<<<<<<<<<<<<<<<<<<<<", "S000000000UTO9001014F3401017<<<<<<<<<<<<<<02"],
  },
  itinerary: {
    title: "Round-trip Flight Reservation",
    lines: [
      ["Passenger", HOLDER],
      ["Booking ref.", "DEMO42"],
      ["Outbound", "XX 101  -  Day 1  09:40 -> 14:15"],
      ["Return", "XX 102  -  Day 30  16:20 -> 21:05"],
      ["Status", "Reserved (not ticketed)"],
    ],
  },
  accommodation: {
    title: "Hotel Booking Confirmation",
    lines: [
      ["Guest", HOLDER],
      ["Hotel", "Sample Harbour Hotel"],
      ["Address", "88 Harbour Road"],
      ["Stay", "29 nights, 1 room, 1 adult"],
      ["Confirmation", "HB-000123"],
    ],
  },
  financial_proof: {
    title: "Bank Balance Certificate",
    lines: [
      ["Account holder", HOLDER],
      ["Bank", "Example Savings Bank"],
      ["Account", "**** **** 0000"],
      ["Balance", "USD 18,500.00"],
      ["Period", "Last 6 months, average balance USD 16,900.00"],
    ],
  },
  entry_record: {
    title: "Visa and Entry Stamp Page",
    lines: [
      ["Holder", HOLDER],
      ["Visa type", "Long-stay (work)"],
      ["Visa No.", "V0000000"],
      ["Entry", "Admitted at Sample International Airport"],
      ["Validity", "90 days from date of entry"],
    ],
  },
  purpose_proof: {
    title: "Employment Contract (Summary)",
    lines: [
      ["Employee", HOLDER],
      ["Employer", "Example Engineering Co., Ltd."],
      ["Position", "Senior engineer"],
      ["Term", "2 years, full time"],
      ["Salary", "USD 5,200 per month"],
    ],
  },
  address_proof: {
    title: "Residential Lease Agreement",
    lines: [
      ["Tenant", HOLDER],
      ["Landlord", "Sample Property Management"],
      ["Address", "Unit 1204, 88 Harbour Road"],
      ["Term", "12 months"],
      ["Rent", "USD 1,100 per month"],
    ],
  },
  health_check: {
    title: "Medical Examination Report",
    lines: [
      ["Examinee", HOLDER],
      ["Institution", "Sample Designated Health Center"],
      ["Chest X-ray", "Normal"],
      ["Blood tests", "Within normal ranges"],
      ["Conclusion", "Fit - no conditions of public-health concern"],
    ],
  },
  current_permit: {
    title: "Residence Permit (Current)",
    lines: [
      ["Holder", HOLDER],
      ["Permit No.", "RP00000000"],
      ["Category", "Work"],
      ["Valid until", "End of current term"],
      ["Issuing office", "Sample Immigration Office"],
    ],
  },
  continuation_proof: {
    title: "Employer Letter - Project Extension",
    lines: [
      ["Employee", HOLDER],
      ["Employer", "Example Engineering Co., Ltd."],
      ["Statement", "The employee's assignment is extended by 6 months."],
      ["Contact", "hr@example.com"],
    ],
  },
  residence_history: {
    title: "Residence Permit History",
    lines: [
      ["Holder", HOLDER],
      ["Permit 1", "Work - years 1 to 2"],
      ["Permit 2", "Work - years 3 to 4"],
      ["Permit 3", "Work - year 5 (current)"],
      ["Gaps", "None"],
    ],
  },
  income_proof: {
    title: "Income and Tax Statement",
    lines: [
      ["Taxpayer", HOLDER],
      ["Annual income", "USD 64,000"],
      ["Tax paid", "USD 9,600"],
      ["Years covered", "Last 5 years, no arrears"],
    ],
  },
  criminal_record: {
    title: "Police Clearance Certificate",
    lines: [
      ["Subject", HOLDER],
      ["Issued by", "Sample National Police Records Office"],
      ["Result", "No criminal record found"],
      ["Reference", "PCC-000000"],
    ],
  },
  loss_report: {
    title: "Police Report - Lost Passport",
    lines: [
      ["Reporter", HOLDER],
      ["Item", "Passport No. S00000000"],
      ["Circumstances", "Lost in a taxi, reported the same day"],
      ["Report No.", "LR-000000"],
      ["Station", "Sample City Central Police Station"],
    ],
  },
  identity_proof: {
    title: "National Identity Card (Copy)",
    lines: [
      ["Name", HOLDER],
      ["ID No.", "000000-00-0000"],
      ["Nationality", "UTOPIAN"],
      ["Date of birth", "01 JAN 1990"],
    ],
  },
}

/* ---------------- PDF（A4，标准 Helvetica/Courier 字体，仅 ASCII） ---------------- */

const esc = (s) => s.replace(/[\\()]/g, (c) => "\\" + c)

function pageContent({ title, lines, mrz }) {
  const ops = []
  // 斜向水印，先画以免盖住正文
  ops.push("q 0.93 0.93 0.93 rg BT /F1 110 Tf 0.766 0.643 -0.643 0.766 120 160 Tm (SAMPLE) Tj ET Q")
  // 顶部色条与标题
  ops.push("0.12 0.23 0.40 rg 0 772 595 70 re f")
  ops.push(`BT /F1 20 Tf 1 1 1 rg 48 800 Td (${esc(title)}) Tj ET`)
  ops.push(`BT /F2 9 Tf 1 1 1 rg 48 783 Td (${esc(ISSUER)}) Tj ET`)
  // 演示说明
  ops.push("0.80 0.20 0.20 rg 48 728 499 26 re f")
  ops.push("BT /F1 11 Tf 1 1 1 rg 60 737 Td (SAMPLE DOCUMENT - FICTIONAL DATA - FOR DEMONSTRATION ONLY) Tj ET")
  // 字段
  let y = 690
  for (const [label, value] of lines) {
    ops.push(`BT /F2 10 Tf 0.45 0.45 0.45 rg 48 ${y} Td (${esc(label)}) Tj ET`)
    ops.push(`BT /F1 12 Tf 0.1 0.1 0.1 rg 190 ${y} Td (${esc(value)}) Tj ET`)
    ops.push(`0.85 0.85 0.85 RG 0.5 w 48 ${y - 9} m 547 ${y - 9} l S`)
    y -= 34
  }
  // 机读区
  if (mrz) {
    ops.push(`0.95 0.95 0.92 rg 40 ${y - 70} 515 66 re f`)
    mrz.forEach((line, i) => ops.push(`BT /F3 12.5 Tf 0 0 0 rg 52 ${y - 30 - i * 22} Td (${esc(line)}) Tj ET`))
  }
  ops.push("BT /F2 8 Tf 0.5 0.5 0.5 rg 48 40 Td (Generated for the IMS demo. Not a real document; contains no personal data.) Tj ET")
  return ops.join("\n")
}

function pdf(doc) {
  const content = pageContent(doc)
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>",
    `<< /Title (${esc(doc.title)} - SAMPLE) /Producer (IMS demo generator) >>`,
  ]
  let out = "%PDF-1.4\n"
  const offsets = []
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out))
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = Buffer.byteLength(out)
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, "latin1")
}

/* ---------------- 证件照 PNG（35×45 mm @ 300 dpi，白底剪影） ---------------- */

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, "ascii"), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function photo() {
  const W = 413
  const H = 531
  const raw = Buffer.alloc((W * 3 + 1) * H)
  const inside = (x, y) => {
    const head = ((x - W / 2) / 88) ** 2 + ((y - 205) / 112) ** 2 <= 1
    const neck = Math.abs(x - W / 2) < 42 && y > 290 && y < 370
    const body = ((x - W / 2) / 190) ** 2 + ((y - 560) / 200) ** 2 <= 1
    return head || neck || body
  }
  for (let y = 0; y < H; y++) {
    const row = y * (W * 3 + 1)
    raw[row] = 0
    for (let x = 0; x < W; x++) {
      // 2×2 超采样，让边缘平滑一些
      let hits = 0
      for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) hits += inside(x + dx, y + dy)
      const v = Math.round(255 - (hits / 4) * (255 - 150))
      raw.fill(v, row + 1 + x * 3, row + 4 + x * 3)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(W, 0)
  ihdr.writeUInt32BE(H, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("tEXt", Buffer.from("Comment\0SAMPLE ID PHOTO - fictional silhouette for the IMS demo", "latin1")),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

for (const [key, doc] of Object.entries(DOCUMENTS)) writeFileSync(join(OUT, `sample-${key.replaceAll("_", "-")}.pdf`), pdf(doc))
writeFileSync(join(OUT, "sample-photo.png"), photo())
console.log(`已生成 ${Object.keys(DOCUMENTS).length + 1} 份演示材料到 ${OUT}`)
