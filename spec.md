# Spec: Progressive Thai Tax

> เวอร์ชัน: `v0.1.0-draft`  
> ปีภาษีเริ่มต้น: **2569 (2026)**  
> แนวคิดหลัก: **Progressive Complexity + Hybrid Architecture** (Pure TS `tax-engine` คำนวณเลข 100% + LLM API แปลภาษาคน ↔ JSON และอธิบายผล)

---

## 1. Goals & Non-Goals

### Goals
1. **First Jobber จบไว (< 60 วินาที):** กรอกแค่ 4 ช่องหลัก (เงินเดือน, โบนัส, ประกันสังคม, ลดหย่อนพื้นฐาน) หรือพิมพ์ภาษาคนแล้วเห็นยอดภาษีทันที
2. **Progressive Disclosure:** ขยายความซับซ้อนตามชีวิตจริง เมื่อเปิดโหมด “มีรายได้เสริม / ลดหย่อนเพิ่ม” ถึงจะแสดง Scenario Diff, What-If Slider และตัวเช็กจุดคุ้มทุนการจดบริษัทเบื้องต้น
3. **คำนวณแม่นยำ ตรวจสอบได้ (Deterministic & Transparent):** แยกกฎภาษีออกจาก UI และไม่ให้ LLM คำนวณตัวเลขภาษีเอง แสดงขั้นตอนการคำนวณ (Breakdown) ทุกบรรทัด
4. **Rule-driven ข้ามปีภาษี:** เพิ่มไฟล์ `tax_rules_2570.json` ในอนาคตได้โดยไม่ต้องแก้ Core Engine

### Non-Goals (Out of Scope สำหรับ MVP)
- ระบบบัญชีบริษัทเต็มรูปแบบ (งบกำไรขาดทุน, กระทบยอด, หัก ณ ที่จ่ายรายใบ)
- การยื่นภาษีเชื่อมระบบกรมสรรพากรจริง
- ระบบ OCR สแกนสลิป / ใบกำกับภาษี / หนังสือรับรอง 50 ทวิ
- ระบบ Login / User Database (ใช้ `localStorage` เก็บ Draft Scenarios บนเครื่องผู้ใช้)

---

## 2. System Architecture

โครงสร้างแนะนำแบบ Monorepo (ใช้ `bun` workspaces):

```text
progressive-thai-tax/
├── packages/
│   └── tax-engine/              # Pure TypeScript (zero framework deps, runs on Browser & Bun)
│       ├── src/
│       │   ├── rules/
│       │   │   └── tax_rules_2569.json
│       │   ├── types.ts
│       │   ├── calculate.ts     # Core personal income tax pipeline
│       │   ├── breakeven.ts     # Individual vs SME quick estimator
│       │   └── index.ts
│       └── tests/
│           └── calculate.test.ts
├── apps/
│   ├── web/                     # React + Tailwind CSS + TypeScript (Vite)
│   │   └── src/
│   │       ├── components/      # FirstJobberForm, NaturalInputBar, ScenarioDiff, BreakevenCard
│   │       └── store/           # localStorage-backed scenario state
│   └── api/                     # Bun HTTP Server (LLM proxy + validation + rate limit)
│       └── src/
│           ├── routes/
│           │   ├── parse.ts     # POST /api/parse
│           │   └── advise.ts    # POST /api/advise
│           └── index.ts
└── package.json
```

### Data Flow Rule
- **คำนวณตัวเลข / เลื่อน Slider / เทียบ Scenario:** รัน `@pkg/tax-engine` ฝั่ง Browser โดยตรง (Latency `0ms`, ไม่เสียค่า API)
- **พิมพ์ภาษาคน / ขอคำอธิบายคำแนะนำ:** ยิงไปที่ `apps/api` (Bun) เพื่อซ่อน API Key, คุม Rate Limit และ Validate JSON Schema ก่อนส่งกลับ

---

## 3. Tax Domain & Data Schema (`packages/tax-engine`)

### 3.1 Input Schema (`TaxInput`)

```ts
export type IncomeType =
  | "40_1" // เงินเดือน โบนัส ค่าจ้างประจำ
  | "40_2" // ฟรีแลนซ์ รับจ้างทั่วไป ค่านายหน้า
  | "40_3" // ค่าลิขสิทธิ์ ค่ากู๊ดวิลล์
  | "40_4" // ดอกเบี้ย เงินปันผล
  | "40_5" // ค่าเช่าทรัพย์สิน
  | "40_6" // วิชาชีพอิสระ (แพทย์ ทนาย บัญชี วิศวกร ฯลฯ)
  | "40_7" // รับเหมาก่อสร้าง/จัดหาวัสดุ
  | "40_8"; // ขายของออนไลน์ ธุรกิจ การพาณิชย์ และอื่นๆ

export type ExpenseMethod = "lump_sum" | "actual";

export interface IncomeItem {
  id: string;
  label: string;
  type: IncomeType;
  grossAnnual: number;
  withholdingTax: number;        // ภาษีหัก ณ ที่จ่ายไปแล้ว
  expenseMethod?: ExpenseMethod; // ใช้กับมาตราที่เลือกหักตามจริงได้
  actualExpense?: number;
}

export interface DeductionsInput {
  // กลุ่มส่วนตัวและครอบครัว
  personal: boolean;             // ค่าเริ่มต้น true (60,000)
  spouseNoIncome: boolean;       // 60,000
  childrenRegular: number;       // คนละ 30,000
  childrenFrom2561: number;      // บุตรคนที่ 2+ เกิดตั้งแต่ พ.ศ. 2561 คนละ 60,000
  prenatalAndBirth: number;      // สูงสุด 60,000 ต่อครรภ์
  parentsCount: number;          // 0-4 คน (คนละ 30,000)
  disabledCareCount: number;     // คนละ 60,000

  // กลุ่มประกันและสังคม
  socialSecurity: number;        // สูงสุด 10,500 (ปีภาษี 2569)
  lifeInsurance: number;         // สูงสุด 100,000
  healthInsurance: number;       // สูงสุด 25,000 (รวมชีวิต+สุขภาพ <= 100,000)
  parentHealthInsurance: number; // สูงสุด 15,000
  spouseLifeInsurance: number;   // สูงสุด 10,000

  // กลุ่มเกษียณ (รวมทุกตัวในกลุ่มนี้ <= 500,000)
  pvdOrGpf: number;              // 15% ของเงินได้ สูงสุด 500,000
  annuityInsurance: number;      // 15% ของเงินได้ สูงสุด 200,000
  rmf: number;                   // 30% ของเงินได้ สูงสุด 500,000
  nsf: number;                   // กอช. สูงสุด 30,000

  // กลุ่มความยั่งยืนและมาตรการรัฐ (ปี 2569)
  thaiEsgAndEsgxNew: number;     // รวมกัน 30% ของเงินได้ สูงสุด 300,000 (แยกจากเพดาน 500,000)
  thaiEsgxFromLtf: number;       // สับเปลี่ยนจาก LTF ปี 2568 สูงสุด 50,000/ปี (2569-2572)
  homeLoanInterest: number;      // สูงสุด 100,000
  solarRooftop: number;          // สูงสุด 200,000 (3 มี.ค. 2569 - 31 ธ.ค. 2571)
  visualArtPurchase: number;     // สูงสุด 100,000 (2568-2570)
  socialEnterprise: number;      // สูงสุด 100,000

  // เงินบริจาค (คำนวณหลังหักค่าใช้จ่ายและลดหย่อนอื่นแล้ว)
  generalDonation: number;       // 1x, รวมไม่เกิน 10% ของเงินได้หลังหักฯ
  doubleDonation: number;        // 2x (การศึกษา/กีฬา/รพ.รัฐ ผ่าน e-Donation), รวมไม่เกิน 10%
  politicalDonation: number;     // สูงสุด 10,000
}

export interface TaxInput {
  taxYear: 2569;
  incomes: IncomeItem[];
  deductions: DeductionsInput;
}
```

### 3.2 Output Schema (`TaxResult`)

```ts
export interface TaxResult {
  taxYear: number;
  totalIncome: number;
  totalExpense: number;
  deductionsApplied: Record<string, number>; // แยกยอดจริงที่ใช้ได้หลังติดเพดาน
  totalDeductions: number;
  netIncome: number;                         // เงินได้สุทธิ
  taxByProgressiveMethod: number;            // วิธีที่ 1: อัตราขั้นบันได
  taxByHalfPercentMethod: number;            // วิธีที่ 2: 0.5% ของ 40(2)-40(8)
  finalTaxBeforeWht: number;                 // เลือกวิธีที่สูงกว่าตามกฎหมาย (หากวิธี 2 <= 5,000 ให้ยกเว้น)
  withholdingTaxTotal: number;
  taxPayableOrRefund: number;                // >0 = ต้องจ่ายเพิ่ม, <0 = ขอคืนได้
  effectiveTaxRate: number;                  // finalTaxBeforeWht / totalIncome
  marginalTaxBracket: number;                // อัตราขั้นสูงสุดที่โดน (%)
  bracketBreakdown: Array<{
    min: number;
    max: number | null;
    rate: number;
    taxableAmount: number;
    taxAmount: number;
  }>;
  warnings: string[];                        // เช่น ชนเพดานกลุ่มเกษียณ 500,000 หรือยังไม่ยืนยันมาตรา
}
```

### 3.3 กฎสำคัญใน `calculate.ts` (Edge Cases ที่ห้ามหลุด)
1. **Cross-category Caps:**
   - `lifeInsurance + healthInsurance <= 100,000` (และ `healthInsurance <= 25,000`)
   - `pvdOrGpf + annuityInsurance + rmf + nsf <= 500,000`
   - `thaiEsgAndEsgxNew` **แยกวงเงิน** จากกลุ่มเกษียณ 500,000 (สูงสุด 30% ของเงินได้พึงประเมิน และ ≤ 300,000)
   - `SSF` ไม่เปิดซื้อใหม่ตั้งแต่ 1 ม.ค. 2568 (ไม่ต้องรวมในลดหย่อนซื้อใหม่ปี 2569)
2. **หักค่าใช้จ่าย 40(1) และ 40(2):**
   - ต้องรวมกันแล้วหักเหมาได้ **50% ไม่เกิน 100,000 บาท** (ไม่ใช่แยกคนละ 100,000)
3. **เงินบริจาค (Donation Cap):**
   - คำนวณเพดาน 10% จาก `เงินได้พึงประเมิน - ค่าใช้จ่าย - ลดหย่อนทั้งหมด (ยกเว้นบริจาค)`
   - บริจาค 2 เท่า (`doubleDonation`) หักก่อน แล้วค่อยคำนวณ `generalDonation` ในวงเงิน 10% ที่เหลือ
4. **วิธีคำนวณภาษี 0.5% (วิธีที่ 2):**
   - ใช้เมื่อมีเงินได้ `40(2)-40(8)` รวมกันตั้งแต่ `120,000 บาท` ขึ้นไป
   - หากภาษีวิธีที่ 2 คำนวณได้ **ไม่เกิน 5,000 บาท** ให้ยกเว้นการใช้วิธีที่ 2 (ใช้แค่วิธีที่ 1)
   - นอกเหนือจากนั้นให้เลือกยอดที่สูงกว่าระหว่างวิธีที่ 1 และวิธีที่ 2

### 3.4 Rule Config File (`tax_rules_2569.json`)
เก็บเฉพาะค่าคงที่ที่เปลี่ยนตามกฎหมายในแต่ละปี:
- `brackets`: ขั้นบันได 0% (0–150k), 5% (150k–300k), 10% (300k–500k), 15% (500k–750k), 20% (750k–1M), 25% (1M–2M), 30% (2M–5M), 35% (>5M)
- `caps`: เพดานทุกหมวดลดหย่อน (รวม `socialSecurity: 10500`, `retirementGroup: 500000`, `thaiEsgGroup: 300000`, `solarRooftop: 200000`, ฯลฯ)
- `expenseRates`: อัตราหักค่าใช้จ่ายเหมาตามมาตรา 40(1)–40(8)

---

## 4. Progressive UI Spec (`apps/web`)

### Layer 1: First Jobber View (Default)
- **Natural Language Input Bar (Optional):** ช่องพิมพ์เดียว *“เช่น เงินเดือน 28,000 โบนัส 2 เดือน ประกันสังคมหักเต็ม”* → ยิง `POST /api/parse` เพื่อเติมค่าลงฟอร์มอัตโนมัติ
- **4-Field Quick Form:** เงินเดือนต่อเดือน (หรือทั้งปี), โบนัสทั้งปี, ประกันสังคม, ลดหย่อนเพิ่มเติม (optional)
- **Instant Result Panel:** แสดงยอดภาษีที่ต้องจ่าย/ได้คืน, ฐานภาษีสูงสุด (Marginal Rate), Effective Tax Rate และปุ่มดู “วิธีคำนวณทีละขั้น”
- **Clear CTA ไป Layer 2:** ปุ่ม Toggle เด่นชัด *“มีรายได้เสริม / ขายของ / อยากลองวางแผนลดหย่อน”*

### Layer 2: Expansion & Scenario Diff View
- เพิ่มรายการรายได้หลายทางเลือกมาตรา `40(1)–40(8)` + เลือกหักเหมา vs หักตามจริง
- เปิดหมวดลดหย่อนครบทุกกลุ่มตามปีภาษี 2569
- **What-If Sliders:** ปรับยอดรายได้เสริม หรือยอดซื้อลดหย่อน (เช่น Thai ESG / RMF) แล้วเห็นผลต่างทันที
- **Scenario Diff Card:** เทียบ Baseline กับ Scenario A / B ข้างกัน แสดง:
  - ส่วนต่างภาษีที่ประหยัดได้ (`ΔTax`)
  - เงินสดที่ต้องจ่ายจริง (`Out-of-pocket`)
  - ระยะเวลาล็อกเงิน (`Lock-up Period`) เช่น Thai ESG 5 ปี vs RMF อายุ 55

### Layer 3: Quick Breakeven Estimator (Individual vs SME)
- รับค่าเพิ่มเติมแค่ 3 ตัว: รายได้ธุรกิจรวม, ต้นทุนจริงประมาณการ, เงินเดือนที่อยากจ่ายตัวเองหากเปิดบริษัท
- คำนวณเปรียบเทียบแบบประมาณการคร่าวๆ:
  - บุคคลธรรมดา (40(8) เหมา vs ตามจริง)
  - นิติบุคคล SME (ยกเว้นภาษี 300,000 บาทแรก, กำไรส่วนเกิน 300k–3M เสีย 15%, เกิน 3M เสีย 20%) + ภาษีเงินได้จากเงินเดือนกรรมการ
  - แจ้งเตือนเมื่อรายได้ถึงเกณฑ์ **VAT 1.8 ล้านบาท/ปี**
- แสดง **Disclaimer ชัดเจน** ว่าเป็นตัวเลขประมาณการเบื้องต้น ยังไม่รวมค่าทำบัญชี/สอบบัญชีรายปีและเงินปันผล

---

## 5. Bun Backend API Contracts (`apps/api`)

### 5.1 `POST /api/parse`
แปลงข้อความภาษาคน → Draft `Partial<TaxInput>` (ห้ามคำนวณภาษีใน endpoint นี้)

- **Request:**
  ```json
  {
    "taxYear": 2569,
    "text": "เงินเดือน 28,000 โบนัส 2 เดือน รับฟรีแลนซ์ 80,000 หัก ณ ที่จ่าย 3% ซื้อประกันสุขภาพ 18,000"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "draft": {
      "incomes": [
        { "label": "เงินเดือน", "type": "40_1", "grossAnnual": 336000, "withholdingTax": 0 },
        { "label": "โบนัส", "type": "40_1", "grossAnnual": 56000, "withholdingTax": 0 },
        { "label": "ฟรีแลนซ์", "type": "40_2", "grossAnnual": 80000, "withholdingTax": 2400 }
      ],
      "deductions": {
        "healthInsurance": 18000
      }
    },
    "uncertainties": [
      "ไม่พบข้อมูลภาษีหัก ณ ที่จ่ายจากเงินเดือน/โบนัส ตั้งค่าเริ่มต้นเป็น 0 กรุณาตรวจสอบ",
      "งานฟรีแลนซ์จัดไว้เป็นมาตรา 40(2) กรุณายืนยันหากเป็นวิชาชีพอิสระ 40(6) หรือธุรกิจ 40(8)"
    ]
  }
  ```
- **Guardrails:** Validate response จาก LLM ด้วย `zod` ทุกครั้ง, ถ้า JSON พังหรือค่าติดลบให้คืน `422` พร้อม fallback ให้ผู้ใช้กรอกมือเอง

### 5.2 `POST /api/advise`
รับผลลัพธ์ที่ `tax-engine` คำนวณมาแม่นๆ แล้วให้ LLM แปลเป็นคำแนะนำภาษาคนที่อ่านง่าย

- **Request:**
  ```json
  {
    "baseline": { "...TaxResult" },
    "scenarios": [{ "name": "ซื้อ Thai ESG 30,000", "result": { "...TaxResult" }, "cashOut": 30000, "lockup": "5 ปี" }]
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "summary": "ข้อความสรุป 2-3 ประโยค",
    "recommendations": [
      {
        "title": "ข้อสังเกตหลัก",
        "detail": "อ้างอิงเฉพาะตัวเลขที่ส่งเข้ามาใน payload",
        "tradeoff": "ประหยัดภาษีได้ X บาท แต่เงินล็อกนาน Y ปี"
      }
    ]
  }
  ```
- **Guardrails:** System prompt ต้องระบุชัดว่า **“ห้ามคำนวณหรือแต่งตัวเลขใหม่ ให้ใช้เฉพาะตัวเลขจาก JSON payload เท่านั้น”**

---

## 6. Non-Functional Requirements & Guardrails
- **Privacy:** ไม่บันทึกข้อความรายได้ของผู้ใช้ลง Database หรือ Server Logs
- **Rate Limiting:** จำกัดจำนวน request ต่อ IP บน `/api/parse` และ `/api/advise` เพื่อกันบิล LLM บาน
- **Graceful Degradation:** ถ้า LLM API ล่ม / Timeout (> 8 วินาที) หรือเกินโควต้า แอพยังต้องคำนวณและใช้งานผ่านฟอร์มมือได้ 100%
- **Legal Disclaimer:** แสดงชัดเจนใต้ผลลัพธ์และหน้า Breakeven ว่า *“เครื่องมือนี้ใช้เพื่อการประมาณการและวางแผนเบื้องต้นเท่านั้น ไม่ใช่คำแนะนำทางภาษีหรือกฎหมายจากผู้สอบบัญชี กรุณาตรวจสอบกับกรมสรรพากรหรือผู้เชี่ยวชาญก่อนยื่นจริง”*
