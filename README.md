<p align="center">
  <img src="./logo.png" alt="HOW MUCH Logo" width="180" />
</p>

<h1 align="center">HOW MUCH</h1>

<p align="center">
  <strong>Progressive Thai Personal Income Tax Calculator & Scenario Planner (ปีภาษี 2569)</strong><br />
  คำนวณภาษีเงินได้บุคคลธรรมดาแบบ Real-time <code>0ms</code> บนเครื่องผู้ใช้ พร้อม AI ช่วยแปลงภาษาคนและสรุปแผนลดหย่อน
</p>

---

## Key Features

- **Layer 1 — First Jobber View (< 60 วินาที):** กรอกแค่ 4 ช่องหลัก (เงินเดือน, โบนัส, ประกันสังคม, ประกันสุขภาพ/หัก ณ ที่จ่าย) หรือพิมพ์ภาษาคนให้ AI ช่วยดึงข้อมูล เห็นยอดภาษีที่ต้องจ่าย/ได้คืน ฐานภาษีสูงสุด (Marginal Rate) และวิธีคำนวณทีละขั้นทันที
- **Layer 2 — Expansion & Scenario Diff:**
  - รองรับรายได้หลายทางตามมาตรา `40(1)–40(8)` พร้อมสลับหักค่าใช้จ่ายเหมา vs หักตามจริง
  - ค่าลดหย่อนครบทุกหมวดปีภาษี 2569 พร้อมคำนวณเพดานซ้อนทับอัตโนมัติ (40(1)+40(2) ≤ 100k, ประกันชีวิต+สุขภาพ ≤ 100k, กลุ่มเกษียณ ≤ 500k, Thai ESG/ESGX แยกวงเงิน 300k, Solar Rooftop 200k, บริจาค 2 เท่าก่อนในเพดาน 10%, วิธีที่ 2 0.5%)
  - **What-If Sliders & Scenario Diff:** เลื่อนปรับยอดลงทุน Thai ESG / RMF / รายได้เสริม เห็นส่วนต่างภาษี (`ΔTax`), เงินสดที่จ่าย (`Cash Out`) และระยะเวลาล็อกเงินแบบ `0ms` พร้อมปุ่มให้ AI ช่วยอ่าน Trade-off
- **Layer 3 — Quick Breakeven Estimator (Individual vs SME):** เปรียบเทียบภาระภาษีคร่าวๆ ระหว่างบุคคลธรรมดา 40(8) หักเหมา / หักตามจริง กับบริษัทจำกัด (SME) พร้อมแจ้งเตือนเกณฑ์ **VAT 1.8 ล้านบาท/ปี**
- **Deterministic & Privacy-First:** ตัวเลขภาษี 100% คำนวณโดย `@how-much/tax-engine` (ไม่ให้ LLM คิดเลขเอง), บันทึก Draft บน `localStorage` ของเครื่องผู้ใช้ และไม่บันทึกข้อมูลรายได้ลง Database หรือ Server Logs

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Monorepo & Runtime** | [Bun](https://bun.sh/) (`>= 1.2`) + Bun Workspaces |
| **Tax Engine** | Pure TypeScript (`@how-much/tax-engine`) — zero framework dependencies, รันได้ทั้ง Browser & Bun |
| **Frontend** | React 19 + TypeScript (`strict: true`) + Vite 6 + Tailwind CSS v4 + Lucide Icons |
| **Backend API** | Bun HTTP Server + [Hono](https://hono.dev/) + [Zod](https://zod.dev/) boundary validation + In-memory Rate Limiter |
| **AI Integration** | OpenAI-compatible Chat Completions API (Structured JSON Output + Zod Verification + Graceful Degradation) |
| **Testing** | `bun test` (Unit & API Integration tests) |

---

## Project Structure

```text
How-much/
├── how-much-web/                   # Main Bun Workspace Monorepo
│   ├── package.json                # Root scripts (dev, test, build, typecheck)
│   ├── tsconfig.base.json          # Shared strict TypeScript config
│   ├── scripts/
│   │   └── dev.ts                  # Parallel dev runner (API + Web)
│   ├── packages/
│   │   └── tax-engine/             # @how-much/tax-engine (Pure TS)
│   │       ├── src/rules/tax_rules_2569.json
│   │       ├── src/calculate.ts
│   │       ├── src/breakeven.ts
│   │       └── tests/calculate.test.ts
│   └── apps/
│       ├── api/                    # @how-much/api (Bun + Hono + Zod)
│       │   ├── src/                # app.ts, config.ts, llm.ts, middleware.ts, schemas.ts
│       │   ├── tests/api.test.ts
│       │   └── .env.example
│       └── web/                    # @how-much/web (React + TS + Tailwind CSS)
│           ├── public/logo.png
│           └── src/
│               ├── pages/          # TaxCalculatorPage.tsx
│               ├── components/     # common/, layout/, input/, result/, planning/
│               ├── store/          # useTaxStore.ts (localStorage-backed)
│               └── lib/            # api.ts, format.ts
├── spec.md                         # Product & Tax Domain Specification
├── system_design.md                # Architecture, API Contracts & Design System
├── checklist.md                    # Implementation Phases Checklist
├── commit_rules.md                 # Git Workflow & Conventional Commit Rules
└── logo.png                        # Brand Logo
```

---

## Installation & Setup

### Prerequisites
- **[Bun](https://bun.sh/)** `v1.2+`

### 1. Clone & Install Dependencies
```bash
git clone <your-repo-url>
cd How-much/how-much-web
bun install
```

### 2. Configure Environment Variables (Optional — สำหรับฟีเจอร์ AI)
หากไม่ตั้งค่า API Key แอพยังสามารถกรอกฟอร์มและคำนวณภาษีทุกฟังก์ชันได้ **100%** (Manual-only mode)

สร้างไฟล์ `.env.local` ที่ root (`How-much/.env.local`) หรือใน `how-much-web/apps/api/.env.local` โดยอ้างอิงจาก [apps/api/.env.example](./how-much-web/apps/api/.env.example):

```env
PORT=3001
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# OpenAI-compatible endpoint (รองรับทั้ง LLM_* และ AI_*)
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=your-api-key-here
LLM_MODEL=gpt-4o-mini
LLM_TIMEOUT_MS=15000

RATE_LIMIT_MAX=20
RATE_LIMIT_WINDOW_MS=60000
```

### 3. Run Development Servers
```bash
cd How-much/how-much-web
bun run dev
```
คำสั่งนี้จะรันพร้อมกันทั้ง 2 ฝั่ง:
- **Web App:** `http://localhost:5173`
- **Bun API:** `http://localhost:3001`

หรือรันแยกทีละฝั่ง:
```bash
bun run dev:api   # รันเฉพาะ Bun API
bun run dev:web   # รันเฉพาะ Vite React Web
```

---

## How to Use

1. **โหมดเริ่มต้น (First Jobber):**
   - กรอกเงินเดือนต่อเดือน, โบนัสทั้งปี, ประกันสังคม (กดปุ่ม `เต็มสิทธิ 10,500` ได้ทันที) และประกันสุขภาพ/ภาษีหัก ณ ที่จ่าย
   - หรือพิมพ์ภาษาคนในช่องด้านบน เช่น *"เงินเดือน 28,000 โบนัส 2 เดือน ประกันสังคมเต็ม ซื้อประกันสุขภาพ 18,000"* → กด **ดึงข้อมูล** → ตรวจสอบและกดยืนยันเพื่อเติมค่าลงฟอร์ม
   - ดูยอด **HOW MUCH** บน Receipt Card ทางขวา และกด **"ดูวิธีคำนวณทีละขั้น (Breakdown)"** เพื่อตรวจสอบสูตรและเพดานลดหย่อนทุกบรรทัด
2. **โหมดขยาย & วางแผนลดหย่อน (Layer 2):**
   - กดปุ่ม **"มีรายได้เสริม / ขายของ / ลองวางแผนเทียบลดหย่อน"**
   - เพิ่มรายการรายได้มาตรา `40(1)–40(8)` และเปิดหมวดลดหย่อนครบทุกกลุ่มของปี 2569
   - เลื่อน **What-If Sliders** เพื่อเทียบแผนซื้อ Thai ESG / RMF / ประกันแบบ `0ms` และกด **"ให้ AI ช่วยอ่านผลเทียบ"** เพื่อดูสรุป Trade-off สภาพคล่อง
3. **เช็กจุดคุ้มทุนจดบริษัท (Layer 3):**
   - ในโหมดขยาย กดปุ่ม **"รายได้เท่านี้ควรจดบริษัทไหม?"** ใส่รายได้ธุรกิจ ต้นทุนจริง และเงินเดือนกรรมการ เพื่อเทียบภาษีบุคคลธรรมดา vs บริษัทจำกัด (SME) และตรวจเกณฑ์ VAT 1.8 ล้านบาท/ปี

---

## Scripts & Verification

รันคำสั่งทั้งหมดจากโฟลเดอร์ `how-much-web/`:

```bash
bun test            # รัน Unit tests (tax-engine) และ API tests
bun run typecheck   # ตรวจ TypeScript (strict: true) ทั้ง 3 workspace
bun run build       # Build production bundle ของ apps/web
```

---

## API Endpoints (`apps/api`)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/v1/health` | ตรวจสถานะเซิร์ฟเวอร์ ปีภาษีที่รองรับ และสถานะ LLM |
| `GET` | `/api/v1/tax-rules/:year` | ดึงไฟล์กฎภาษีของปีนั้นๆ (เช่น `/api/v1/tax-rules/2569`) |
| `POST` | `/api/v1/tax-parses` | แปลงข้อความภาษาคนเป็น Draft `TaxInput` (ต้องยืนยันก่อนใช้) |
| `POST` | `/api/v1/tax-advice` | สรุปคำแนะนำและ Trade-off จากผลคำนวณของ `tax-engine` |

---

## Documentation

- [spec.md](./spec.md) — Product Specification & Tax Rules
- [system_design.md](./system_design.md) — System Architecture, API Contracts & Design System
- [checklist.md](./checklist.md) — Implementation Checklist
- [commit_rules.md](./commit_rules.md) — Git Workflow & Commit Message Conventions

---

## Disclaimer

> เครื่องมือนี้ใช้เพื่อการประมาณการและวางแผนภาษีเบื้องต้นเท่านั้น ไม่ใช่คำแนะนำทางภาษี การเงิน หรือกฎหมายจากผู้สอบบัญชี กรุณาตรวจสอบข้อมูลและเงื่อนไขล่าสุดกับกรมสรรพากรหรือผู้เชี่ยวชาญก่อนยื่นแบบจริง
