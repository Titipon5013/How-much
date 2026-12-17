# System Design: HOW MUCH

> **HOW** (`#111111`) **MUCH** (`#FACC15`) — Progressive Thai Tax Calculator & Scenario Planner  
> เวอร์ชันเอกสาร: `v1.0` | ปีภาษีเริ่มต้น: **2569 (2026)** | Stack: `React + Tailwind + TS` · `Bun API` · `Pure TS tax-engine`

---

## 1. High-Level Architecture

ออกแบบแบบ **Hybrid Monorepo (Client-First Compute + Edge-Validated AI Proxy)** เพื่อให้หน้าเว็บคำนวณได้ทันที `0ms` และให้ `Bun` Backend รับหน้าที่เฉพาะงานที่ต้องซ่อน API Key, คุม Rate Limit และตรวจสอบข้อมูลจาก LLM

```mermaid
flowchart LR
  subgraph Client["apps/web (React + Vite + Tailwind + TS)"]
    UI["Progressive UI (Layer 1 -> 2 -> 3)"]
    EngineWeb["@how-much/tax-engine (Pure TS)"]
    Store["localStorage (Draft Scenarios)"]
    UI --> EngineWeb
    UI <--> Store
  end

  subgraph API["apps/api (Bun HTTP Server)"]
    Guard["Boundary Guard (CORS, Rate Limit, Zod)"]
    ParseRoute["POST /api/v1/tax-parses"]
    AdviseRoute["POST /api/v1/tax-advice"]
    RulesRoute["GET /api/v1/tax-rules/:year"]
    HealthRoute["GET /api/v1/health"]
    EngineApi["@how-much/tax-engine (Rules Source)"]
    Guard --> ParseRoute
    Guard --> AdviseRoute
    Guard --> RulesRoute
    Guard --> HealthRoute
    RulesRoute --> EngineApi
  end

  subgraph External["Untrusted External Service"]
    LLM["LLM API (Structured Output)"]
  end

  UI -- "HTTPS JSON" --> Guard
  ParseRoute -- "Timeout 8s + Zod Verify" --> LLM
  AdviseRoute -- "Timeout 8s + Zod Verify" --> LLM
```

### Design Principles (Contract-First & Hyrum's Law)
1. **Contract First:** ทุกขอบเขต (`web ↔ api`, `api ↔ llm`, `web ↔ tax-engine`) ต้องมี TypeScript interface และ Zod schema กำหนดล่วงหน้า
2. **Validate at Boundaries Only:** ตรวจข้อมูลเฉพาะจุดเข้า-ออก (API route handlers, form submit, LLM response, env config) ส่วนโค้ดภายในเชื่อใจ Type Contract
3. **One-Version & Additive Evolution:** ใช้ Endpoint เดียวแบบขยายฟิลด์ `optional` แทนการแตกหลายเวอร์ชัน เพื่อไม่ให้ผู้ใช้เดิมพัง
4. **LLM Never Computes Tax:** `tax-engine` เป็น Single Source of Truth สำหรับตัวเลขทุกตัว

---

## 2. API Design (`apps/api` — Bun)

### 2.1 Conventions
| Convention | Standard | Example |
|---|---|---|
| Base path | `/api/tax-*` (ใช้ `/api/v1/...` เผื่ออนาคต) | `POST /api/v1/tax-parses` |
| Naming | Plural nouns / resources, no verbs | `/tax-rules/:year`, `/tax-parses` |
| Fields & query params | `camelCase` | `taxYear`, `withholdingTax`, `isComplete` |
| Booleans | `is` / `has` / `can` prefix | `isCapped`, `hasSideIncome` |
| Enums | `UPPER_SNAKE_CASE` | `"LUMP_SUM"`, `"ACTUAL"`, `"VALIDATION_ERROR"` |
| Currency | `number` (บาท, ปัดทศนิยมสูงสุด 2 ตำแหน่ง) | `336000`, `10500` |

### 2.2 Consistent Error Contract (ทุก Endpoint ใช้รูปแบบเดียวกัน)

```ts
export type ErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "UPSTREAM_LLM_ERROR"
  | "UPSTREAM_TIMEOUT"
  | "INTERNAL_ERROR";

export interface APIError {
  error: {
    code: ErrorCode;
    message: string;       // ข้อความภาษาไทย/อังกฤษที่อ่านเข้าใจง่าย
    details?: unknown;     // เช่น zod.flatten() เฉพาะกรณี 422
    requestId: string;     // correlation ID สำหรับไล่บั๊ก
  };
}
```

| HTTP Status | ความหมาย | เมื่อไหร่ที่ใช้ |
|---|---|---|
| `400` | `BAD_REQUEST` | JSON พัง หรือขาด Header ที่จำเป็น |
| `404` | `NOT_FOUND` | ขอ `tax-rules` ของปีภาษีที่ยังไม่รองรับ |
| `409` | `CONFLICT` | Request ซ้ำขณะ In-flight (กรณีใช้ Idempotency-Key) |
| `422` | `VALIDATION_ERROR` | Payload ไม่ผ่าน Zod schema หรือค่าติดลบ/เกินขอบเขต |
| `429` | `RATE_LIMITED` | ยิงเกิน Rate limit ต่อ IP (ส่ง `Retry-After` header) |
| `502` | `UPSTREAM_LLM_ERROR` | LLM ตอบข้อมูลผิด schema หรือ API ล่ม (Untrusted output) |
| `504` | `UPSTREAM_TIMEOUT` | LLM ไม่ตอบภายใน 8 วินาที |
| `500` | `INTERNAL_ERROR` | ข้อผิดพลาดภายในระบบ (ห้ามเปิดเผย stack trace / secret) |

---

### 2.3 Endpoints

#### 1. `GET /api/v1/health`
ตรวจสถานะ Server และ config ความพร้อม (ไม่เปิดเผย secret)
```json
{
  "status": "ok",
  "supportedTaxYears": [2569],
  "llmEnabled": true,
  "timestamp": "2026-12-17T16:30:00.000Z"
}
```

#### 2. `GET /api/v1/tax-rules/:year`
คืนค่าไฟล์กฎภาษี JSON ของปีนั้น (ให้ Frontend cache และแสดงอ้างอิงเพดานบน UI ได้ตรงกับ Engine เสมอ)
- **Path param:** `year` (`2569`)
- **Headers:** `Cache-Control: public, max-age=3600`
- **Response (`200 OK`):**
```json
{
  "taxYear": 2569,
  "version": "2569.1",
  "brackets": [
    { "min": 0, "max": 150000, "rate": 0 },
    { "min": 150000, "max": 300000, "rate": 0.05 }
  ],
  "caps": {
    "personal": 60000,
    "socialSecurity": 10500,
    "lifeAndHealthGroup": 100000,
    "healthInsurance": 25000,
    "retirementGroup": 500000,
    "thaiEsgGroup": 300000,
    "solarRooftop": 200000
  }
}
```

#### 3. `POST /api/v1/tax-parses`
แปลงข้อความภาษาคน → Draft `TaxInput` JSON (ใช้ LLM Structured Output + Zod verify; **ห้ามคำนวณภาษีใน Endpoint นี้**)

- **Headers (Optional):** `Idempotency-Key` (client สร้างต่อ 1 intent ของการกดปุ่ม Parse เพื่อกันดับเบิลคลิก)
- **Request:**
```json
{
  "taxYear": 2569,
  "text": "เงินเดือน 28,000 โบนัส 2 เดือน รับฟรีแลนซ์ 80,000 หัก ณ ที่จ่าย 3% ซื้อประกันสุขภาพ 18,000"
}
```
- **Validation Rules (Boundary):**
  - `taxYear` ต้องอยู่ใน `supportedTaxYears`
  - `text` ความยาว `5..1000` ตัวอักษร (trim แล้ว)
- **Response (`200 OK`):**
```json
{
  "draft": {
    "taxYear": 2569,
    "incomes": [
      {
        "id": "inc_1",
        "label": "เงินเดือน",
        "type": "INCOME_40_1",
        "grossAnnual": 336000,
        "withholdingTax": 0
      },
      {
        "id": "inc_2",
        "label": "โบนัส",
        "type": "INCOME_40_1",
        "grossAnnual": 56000,
        "withholdingTax": 0
      },
      {
        "id": "inc_3",
        "label": "ฟรีแลนซ์",
        "type": "INCOME_40_2",
        "grossAnnual": 80000,
        "withholdingTax": 2400
      }
    ],
    "deductions": {
      "healthInsurance": 18000
    }
  },
  "uncertainties": [
    {
      "field": "incomes[0].withholdingTax",
      "reason": "ไม่พบข้อมูลภาษีหัก ณ ที่จ่ายของเงินเดือน ตั้งค่าเริ่มต้นเป็น 0 กรุณาตรวจสอบ"
    },
    {
      "field": "incomes[2].type",
      "reason": "งานฟรีแลนซ์จัดเป็น 40(2) เบื้องต้น กรุณายืนยันหากเป็น 40(6) หรือ 40(8)"
    }
  ],
  "meta": {
    "requestId": "req_01j...",
    "requiresUserConfirmation": true
  }
}
```

#### 4. `POST /api/v1/tax-advice`
รับผลลัพธ์จาก `tax-engine` (`baseline` + `scenarios`) แล้วให้ LLM สรุปคำแนะนำและ Trade-off เรื่องสภาพคล่องเป็นภาษาคน

- **Request:**
```json
{
  "taxYear": 2569,
  "baseline": {
    "label": "ปัจจุบัน",
    "totalIncome": 472000,
    "netIncome": 300000,
    "finalTaxBeforeWht": 7500,
    "taxPayableOrRefund": 5100,
    "effectiveTaxRate": 0.0159,
    "marginalTaxBracket": 0.05
  },
  "scenarios": [
    {
      "label": "ซื้อ Thai ESG 30,000",
      "cashOut": 30000,
      "lockupLabel": "5 ปี",
      "finalTaxBeforeWht": 6000,
      "deltaTax": -1500
    }
  ]
}
```
- **Validation Rules (Boundary):**
  - `scenarios` สูงสุด `1..5` รายการ
  - ทุกค่าตัวเลขต้อง finite และไม่เป็น `NaN`
- **Response (`200 OK`):**
```json
{
  "summary": "ตอนนี้ฐานภาษีสูงสุดของคุณอยู่ที่ 5% การซื้อ Thai ESG 30,000 บาทช่วยลดภาษีได้ 1,500 บาท",
  "highlights": [
    {
      "scenarioLabel": "ซื้อ Thai ESG 30,000",
      "verdict": "TAX_SAVING_LOW_URGENCY",
      "detail": "ประหยัดภาษีได้ 1,500 บาท (5% ของเงินลงทุน) แต่เงินจะถูกล็อก 5 ปี",
      "tradeoff": "เหมาะถ้าเป็นเงินเย็นอยู่แล้ว ไม่จำเป็นต้องรีบซื้อเพื่อลดภาษีอย่างเดียว"
    }
  ],
  "disclaimer": "คำแนะนำนี้สร้างจากตัวเลขประมาณการเบื้องต้น ไม่ใช่คำปรึกษาทางการเงินหรือกฎหมาย",
  "meta": {
    "requestId": "req_01j..."
  }
}
```

### 2.4 Idempotency & Retry Policy
- สำหรับ MVP ที่เป็น **Stateless Proxy**: `tax-parses` และ `tax-advice` ไม่มีการตัดเงินหรือแก้ไขฐานข้อมูล แต่ฝั่ง Frontend ต้องล็อกปุ่มขณะยิง + ใช้ `AbortController` เมื่อผู้ใช้พิมพ์ใหม่
- **เมื่อขยายสู่ Phase ถัดไป (มี DB บันทึก Scenario / โควต้า Paid Plan):**
  - Client ส่ง `Idempotency-Key` ที่ผูกกับ intent (ห้ามสร้าง `crypto.randomUUID()` ใหม่ทุกครั้งที่ retry)
  - Server Claim Key ด้วย **Atomic Unique Constraint** (`INSERT ... ON CONFLICT`) + เก็บ `requestHash`
  - Key เดิมแต่ payload ต่าง → คืน `422 VALIDATION_ERROR`
  - Key เดิมยัง `in_progress` → คืน `409 CONFLICT`
  - Retention window อย่างน้อยนานกว่าระยะ retry สูงสุดของ Client/Queue

---

## 3. Internal Module Contract (`packages/tax-engine`)

ใช้ Branded Types เพื่อป้องกันสลับค่าข้ามประเภท และ Discriminated Unions สำหรับผลลัพธ์ของแต่ละโหมด:

```ts
export type TaxYear = 2569;
export type IncomeId = string & { readonly __brand: "IncomeId" };
export type ScenarioId = string & { readonly __brand: "ScenarioId" };

export type TaxOutcome =
  | { type: "PAY_MORE"; amount: number }
  | { type: "REFUND"; amount: number }
  | { type: "BREAK_EVEN"; amount: 0 };

export interface TaxEngine {
  calculatePersonalTax(input: TaxInput): TaxResult;
  compareScenarios(baseline: TaxInput, variants: ScenarioVariant[]): ScenarioDiffResult;
  estimateBreakeven(input: BreakevenInput): BreakevenResult;
}
```

---

## 4. UI & Design System: “HOW MUCH” (Hip-hop & Money — Clean Minimal)

> **โจทย์ความสวยงาม:** ได้กลิ่นอาย Streetwear / Hip-hop & Money ที่ชัดเจน มีคาแรคเตอร์ **แต่ต้องไม่รก** อ่านตัวเลขภาษีและภาษาไทยง่ายที่สุด

### 4.1 Brand Identity & Logo
- **Wordmark:** `HOW` (**Jet Black `#111111`**) + `MUCH` (**Street Gold `#FACC15`**)
  - เพื่อให้คำว่า **`MUCH`** อ่านชัดบนพื้นสว่างตามเกณฑ์ Contrast (WCAG AA) ให้ใช้ **ป้ายสติกเกอร์ดำขอบคมรองหลังคำว่า `MUCH`** หรือใส่กรอบเส้นดำคม (`-webkit-text-stroke: 1px #111111` + subtle drop offset `2px 2px 0 #111111`) — ได้ฟีลสติกเกอร์สตรีทและอ่านชัด 100%
- **Sticker / Money Logo:** สติกเกอร์ลายเส้นเรียบง่าย (ไอคอนธนบัตร/เหรียญบาทพร้อมสายฟ้าหรือแว่น/มงกุฎเล็กๆ ขอบขาว Die-cut บางๆ) **ใช้เฉพาะจุดสำคัญเท่านั้น** (มุม Header, Badge แสดงยอดเงินได้คืน, Empty state) ไม่แปะกระจายเต็มหน้าจอ

### 4.2 Color Tokens
| Token | Hex | การใช้งาน |
|---|---|---|
| `--bg-canvas` | `#F7F5F0` | พื้นหลังหลัก (Warm Off-white กระดาษสะอาดตา ไม่จ้าตา) |
| `--bg-surface` | `#FFFFFF` | พื้นหลังการ์ดฟอร์มและผลลัพธ์ |
| `--ink-primary` | `#111111` | คำว่า `HOW`, หัวข้อหลัก, ตัวเลข, ขอบการ์ดคมๆ (`1.5px`) |
| `--ink-muted` | `#52525B` | คำอธิบายรอง, placeholder, label ย่อย |
| `--brand-gold` | `#FACC15` | คำว่า `MUCH`, ปุ่ม CTA หลัก, ไฮไลต์ฐานภาษี/Slider |
| `--money-green` | `#10B981` | ยอด **ขอคืนภาษีได้ (Refund)** และ `ΔTax` ที่ประหยัดเพิ่ม |
| `--tax-red` | `#EF4444` | ยอด **ต้องจ่ายเพิ่ม (Payable)** และ Warning ชนเพดาน |
| `--border-hair` | `#E4E4E7` | เส้นแบ่งตาราง/Breakdown ด้านในการ์ด |

### 4.3 Typography
| Role | Font Family | Weight / Feature | เหตุผล |
|---|---|---|---|
| **Logo / Display** | `Space Grotesk` + `IBM Plex Sans Thai` | `800 ExtraBold`, tracking `-0.03em` | ให้อารมณ์ Street / Modern Hip-hop แต่ยังอ่านง่าย |
| **Numbers / Baht** | `Space Grotesk` | `700 Bold`, `font-variant-numeric: tabular-nums` | ตัวเลขตรงแนวเวลาเลื่อน Slider ไม่กระโดด |
| **Body / Thai UI** | `IBM Plex Sans Thai` | `400 Regular` / `500 Medium` / `600 SemiBold` | วรรณยุกต์และสระไทยคมชัด อ่านสบายในฟอร์ม |

### 4.4 Layout & Anti-Clutter Rules
1. **Desktop (1280px+):** 2-column clean split
   - **ซ้าย (55%):** ช่องพิมพ์ภาษาคน (`NaturalInputBar`) + Progressive Form (เริ่มแค่ 4 ช่องสำหรับ First Jobber)
   - **ขวา (45%, Sticky):** **“Receipt / Cash Card”** สรุปยอด `HOW MUCH` ตัวใหญ่ชัดเจน (จ่ายเพิ่ม / ได้คืน / ฐานภาษี %) + ปุ่มดูสูตรทีละขั้น + ปุ่ม *“ให้ AI ช่วยอ่าน”*
2. **Mobile (< 768px):** Stack แนวตั้ง + **Sticky Bottom Result Bar** โชว์ยอด `HOW MUCH: ฿X,XXX` แบบเรียลไทม์เวลาพิมพ์
3. **Sticker Restraint:** จำกัดไม่เกิน **1–2 จุดต่อหน้าจอ** ใช้ Hard offset shadow เล็กน้อย (`box-shadow: 3px 3px 0 #111111`) เฉพาะ **Primary Card & CTA Button** เท่านั้น ส่วนฟอร์มด้านในใช้ border บางๆ `#E4E4E7` เพื่อไม่ให้รกสายตา
4. **Motion:** ขยับเฉพาะเลขนับขึ้น/ลงเวลาเลื่อน Slider และอนิเมชันกาง Accordion (Progressive Reveal) แบบเร็วกระชับ (`150ms–200ms`)

---

## 5. Security, Privacy & Observability

### Security & Privacy
- **No PII / No Income Logging:** `apps/api` ห้าม `console.log` ฟิลด์ `text`, `baseline`, หรือ `scenarios` (log เฉพาะ `requestId`, `route`, `statusCode`, `latencyMs`, `taxYear`)
- **Prompt Injection Defense:** ใน `/api/parse` ส่งข้อความผู้ใช้เข้าไปใน delimiter ชัดเจน (`<user_input>...</user_input>`) และใช้ Structured Output Schema เท่านั้น ห้ามเชื่อ field เกิน schema
- **CORS Allowlist:** อนุญาตเฉพาะ origin ของ `apps/web` (production domain + localhost dev)
- **Rate Limit:** In-memory sliding window บน Bun (เช่น `20 req / min / IP` สำหรับ `/api/v1/tax-parses` และ `/api/v1/tax-advice`)
- **Environment Validation:** Validate `.env` ด้วย Zod ตอนบูต `apps/api` (ถ้าขาด `LLM_API_KEY` ให้ `llmEnabled: false` และเปิดโหมด Manual-only แทนที่จะ crash)

### Observability
- ทุก response คืน Header `X-Request-Id`
- เก็บ metric ขั้นต่ำ: error rate ตาม `ErrorCode`, upstream LLM latency (p50/p95), และ parse validation failure rate (เพื่อวัดคุณภาพ Prompt)

---

## 6. Deployment Topology & Performance Targets

| Component | Recommended Host | Target Budget |
|---|---|---|
| `apps/web` (Static SPA) | Cloudflare Pages / Vercel | Initial JS `< 200KB gzip`, LCP `< 1.5s`, Slider update `< 16ms (60fps)` |
| `apps/api` (Bun) | Fly.io / Railway / Render | Cold start `< 200ms`, `/health` & `/tax-rules` `< 30ms`, LLM proxy timeout `8s` |
| `packages/tax-engine` | Built into both via Bun workspaces | 100% deterministic unit test pass rate |
