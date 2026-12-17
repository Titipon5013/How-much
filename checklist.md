# Implementation Checklist: Progressive Thai Tax

> ใช้คู่กับ `spec.md` โดยแบ่งเป็นเฟสจากแกนที่เล็กและตรวจสอบได้ที่สุดไปสู่ UI และ LLM Integration

---

## Phase 0: Monorepo & Project Setup
- [ ] สร้างโครงสร้าง Monorepo ด้วย `bun` workspaces (`packages/tax-engine`, `apps/web`, `apps/api`)
- [ ] ตั้งค่า `tsconfig.base.json` ให้เปิด `strict: true` และใช้ TypeScript Path/Workspace Import ข้ามฝั่งได้
- [ ] ตั้งค่า `apps/web` ด้วย React + Vite + Tailwind CSS + TypeScript
- [ ] ตั้งค่า `apps/api` ด้วย Bun HTTP Server (เช่น Hono หรือ `Bun.serve`) พร้อม `.env.example` (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`)
- [ ] เพิ่ม script กลางใน root `package.json`: `dev`, `test`, `build`, `typecheck`

**Done when:** รัน `bun test` และ `bun run dev` ได้พร้อมกันโดยไม่ติด import error ข้ามแพ็กเกจ

---

## Phase 1: Core Tax Engine (`packages/tax-engine`)
- [ ] สร้าง `src/types.ts` ตาม Schema ใน `spec.md` (`TaxInput`, `IncomeItem`, `DeductionsInput`, `TaxResult`)
- [ ] สร้าง `src/rules/tax_rules_2569.json` (ขั้นบันไดภาษี, อัตราค่าใช้จ่ายเหมา 40(1)–40(8), เพดานลดหย่อนปี 2569 ทั้งหมดรวม ประกันสังคม 10,500, Thai ESG/ESGX 300,000, Solar Rooftop 200,000)
- [ ] เขียนฟังก์ชันคำนวณค่าใช้จ่ายตามมาตรา โดยเช็กกฎรวม `40(1) + 40(2)` หักเหมาไม่เกิน 100,000 บาท
- [ ] เขียนฟังก์ชันคำนวณค่าลดหย่อนพร้อม Cross-category Caps:
  - [ ] ประกันชีวิต + ประกันสุขภาพตนเอง ≤ 100,000 (สุขภาพ ≤ 25,000)
  - [ ] กลุ่มเกษียณ (`PVD/กบข.` + `ประกันบำนาญ` + `RMF` + `กอช.`) ≤ 500,000
  - [ ] `Thai ESG + Thai ESGX (เงินใหม่)` แยกวงเงิน (≤ 30% และ ≤ 300,000) + `Thai ESGX จาก LTF` ≤ 50,000
  - [ ] เงินบริจาค (2 เท่าก่อน แล้วค่อยบริจาคทั่วไป 1 เท่า ภายในเพดาน 10% ของเงินได้หลังหักฯ)
- [ ] เขียนขั้นบันไดภาษี (วิธีที่ 1) และสร้าง `bracketBreakdown` เพื่อแสดงสูตรทีละขั้น
- [ ] เขียนวิธีคำนวณภาษี 0.5% (วิธีที่ 2) สำหรับเงินได้ 40(2)–40(8) ≥ 120,000 พร้อมเงื่อนไขยกเว้นถ้า ≤ 5,000
- [ ] เขียน `warnings[]` สำหรับแจ้งเตือนรายการที่ชนเพดานอัตโนมัติ
- [ ] เขียน Unit Tests (`bun test`) ครอบคลุมกรณี:
  - [ ] First Jobber รายได้ทั้งปีไม่ถึง 150,000 สุทธิ (เสียภาษี 0)
  - [ ] มนุษย์เงินเดือน + โบนัส + หัก ณ ที่จ่าย (กรณีขอคืนภาษี)
  - [ ] ฟรีแลนซ์ 40(2) + เงินเดือน 40(1) ชนเพดานค่าใช้จ่าย 100,000
  - [ ] ประกันสุขภาพ + ชีวิตเกิน 100,000
  - [ ] กลุ่มเกษียณรวมเกิน 500,000 และซื้อ Thai ESG เพิ่มแยกวงเงิน
  - [ ] รายได้ 40(8) เข้าเกณฑ์วิธี 0.5% (ทั้งกรณี ≤ 5,000 และ > 5,000)
  - [ ] บริจาค 2 เท่าร่วมกับบริจาคทั่วไปชนเพดาน 10%

**Done when:** Test ทุกเคสผ่าน 100% และตัวเลขตรงกับการคำนวณมือ/เครื่องคิดเลขกรมสรรพากร

---

## Phase 2: Progressive Frontend UI (`apps/web`)
### Layer 1: First Jobber View
- [ ] สร้างหน้าแรกแบบมินิมอล 4 ช่องหลัก (เงินเดือน, โบนัส, ประกันสังคม, ลดหย่อนพื้นฐาน)
- [ ] แสดงผลลัพธ์ Real-time จาก `@pkg/tax-engine` (ภาษีที่ต้องจ่าย/ได้คืน, Marginal Rate, Effective Rate)
- [ ] เพิ่ม Drawer/Accordion “ดูวิธีคำนวณทีละขั้น” แสดง `bracketBreakdown` และยอดลดหย่อนที่ใช้ได้จริง vs ที่กรอก
- [ ] วางปุ่ม/Toggle เด่นชัดเพื่อขยายไป Layer 2 (*“มีรายได้เสริม / ขายของ / ลองเทียบแผนลดหย่อน”*)

### Layer 2: Expansion & Scenario Diff
- [ ] สร้างตัวจัดการ `IncomeItem[]` (เพิ่ม/ลบรายการ, เลือกมาตรา 40(1)–40(8), สลับหักเหมา vs ตามจริง)
- [ ] สร้างฟอร์มลดหย่อนครบทุกหมวดตามปีภาษี 2569 (ซ่อนไว้ใน Accordion แยกกลุ่ม)
- [ ] สร้าง **What-If Sliders** (ปรับรายได้เสริม / Thai ESG / RMF / ประกัน) เห็นตัวเลขเปลี่ยนแบบ 0ms
- [ ] สร้าง **Scenario Diff View** เทียบ Baseline vs Scenario A/B ข้างกัน (แสดง `ΔTax`, `Cash Out`, และ `Lock-up Period`)
- [ ] บันทึก Draft Scenarios ลง `localStorage` พร้อมปุ่ม Reset ข้อมูล

**Done when:** First Jobber กรอกจบได้ใน < 60 วินาที และสลับมาเทียบ Scenario 2–3 แบบได้ลื่นไหลบนมือถือและเดสก์ท็อป

---

## Phase 3: Bun Backend & LLM Integration (`apps/api`)
- [ ] สร้าง `zod` schemas สำหรับตรวจสอบ Request และ Response ของ `/api/parse` และ `/api/advise`
- [ ] พัฒนา `POST /api/parse` (Structured Output แปลงภาษาคน → `Partial<TaxInput>` + `uncertainties[]`)
- [ ] พัฒนา `POST /api/advise` (ส่ง `TaxResult` JSON ให้ LLM สรุปคำแนะนำโดยห้ามคิดเลขใหม่)
- [ ] เพิ่ม Rate Limiter ต่อ IP และ Timeout (`8s`)
- [ ] เพิ่ม `NaturalInputBar` ในหน้าเว็บ โดย **บังคับให้ผู้ใช้เห็นค่าที่ LLM ดึงมาและกดยืนยัน/แก้ไขก่อนนำไปใช้**
- [ ] ทดสอบ Prompt จริงกับประโยคตัวอย่าง 15–20 รูปแบบ (เช่น เงินเดือนอย่างเดียว, ฟรีแลนซ์หลายทาง, ประโยคกำกวมที่ไม่บอกหัก ณ ที่จ่าย)
- [ ] ทดสอบ **Graceful Degradation:** ปิด API Server หรือจำลอง Timeout แล้วตรวจว่าหน้าเว็บยังใช้งานฟอร์มมือได้ 100%

**Done when:** แปลงประโยคจริงได้ถูกต้อง ≥ 90% และไม่มีกรณีที่ LLM แก้ไขตัวเลขที่ `tax-engine` คำนวณไว้

---

## Phase 4: Quick Breakeven Estimator (Individual vs SME)
- [ ] เขียน `src/breakeven.ts` ใน `packages/tax-engine` เทียบ:
  - [ ] บุคคลธรรมดา (40(8) หักเหมา vs หักตามจริง)
  - [ ] บริษัทจำกัด SME (ยกเว้นภาษี 300,000 แรก, 300k–3M เสีย 15%, >3M เสีย 20% + ภาษีเงินเดือนกรรมการ)
- [ ] เพิ่มการแจ้งเตือนเมื่อรายได้รวมเข้าใกล้หรือเกินเกณฑ์จด **VAT 1.8 ล้านบาท/ปี**
- [ ] เพิ่มการ์ด/Modal “รายได้เท่านี้ควรจดบริษัทไหม?” ใน Layer 2 ของ Frontend พร้อม Disclaimer ชัดเจนว่าไม่รวมค่าทำบัญชี/สอบบัญชีรายปี

**Done when:** ผู้ใช้ใส่รายได้ธุรกิจและต้นทุนจริงแล้วเห็นจุดตัดคร่าวๆ พร้อมข้อจำกัดของตัวเลขประมาณการชัดเจน

---

## Phase 5: Validation, Polish & Launch
- [ ] ใส่ Legal Disclaimer ใต้ผลลัพธ์ทุกหน้าและหน้า Breakeven
- [ ] ตรวจสอบว่าไม่มี Server Log ที่เก็บข้อความรายได้ผู้ใช้
- [ ] ส่งให้ First Jobber 3–5 คน และฟรีแลนซ์ 1–2 คนลองใช้งานจริง เก็บจุดที่งงหรือกรอกผิด
- [ ] Build และ Deploy `apps/web` (Cloudflare Pages / Vercel) และ `apps/api` (Bun host)
- [ ] ตั้งค่า CORS ให้ `apps/api` รับเฉพาะโดเมนของ `apps/web`
