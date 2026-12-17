# Commit Rules & Git Workflow — HOW MUCH

> กติกาการจัดการ Git, การเขียน Commit Message และการออกเวอร์ชันสำหรับโปรเจกต์ **HOW MUCH** (`packages/tax-engine`, `apps/web`, `apps/api`)

---

## 1. Commit Message Format

ใช้รูปแบบ Conventional Commits พร้อม `scope` ของโปรเจกต์:

```text
<type>(<scope>): <อธิบายสั้นๆ ว่าทำอะไร>

<optional body: อธิบาย "ทำไม" (why) ไม่ใช่แค่ทวนสิ่งที่มีอยู่ใน diff>
```

### Types
| Type | ความหมาย |
|---|---|
| `feat` | เพิ่มฟีเจอร์หรือความสามารถใหม่ |
| `fix` | แก้บั๊กหรือแก้สูตรคำนวณ/เงื่อนไขภาษีผิด |
| `refactor` | ปรับโครงสร้างโค้ดโดยไม่เปลี่ยนพฤติกรรม |
| `test` | เพิ่มหรือแก้ Unit / Integration tests |
| `docs` | แก้ไขเอกสาร (`spec.md`, `system-design.md`, `checklist.md`, `README.md`) |
| `chore` | ตั้งค่า repo, dependencies, config, CI, `.gitignore` |

### Scopes
| Scope | ขอบเขตโค้ด |
|---|---|
| `tax-engine` | ฟังก์ชันคำนวณภาษี, breakeven, types ใน `packages/tax-engine` |
| `rules` | ไฟล์กฎภาษีตามปี เช่น `tax_rules_2569.json` |
| `web` | หน้าจอ, state, logic ฝั่ง `apps/web` |
| `api` | HTTP server, routes, middleware, validation ฝั่ง `apps/api` |
| `llm` | Prompt, structured output parser, guardrails ของ LLM |
| `ui` | Design tokens, theme **HOW MUCH**, sticker/logo, shared components |
| `repo` | Monorepo config, scripts, docs, git workflow |

---

## 2. ทำอะไรเสร็จ → Commit ยังไง

| งานที่ทำเสร็จ | ตัวอย่าง Commit Message |
|---|---|
| ตั้งโครง Monorepo / เพิ่ม `package.json`, `tsconfig` | `chore(repo): initialize bun workspace monorepo` |
| เพิ่มหรืออัปเดตกฎภาษีปี 2569 | `feat(rules): add tax_rules_2569.json with verified deduction caps` |
| เขียนสูตรคำนวณหลัก / ข้ามหมวด | `feat(tax-engine): implement progressive tax brackets and cross-category caps` |
| แก้บั๊กสูตรภาษี (เช่น ลืมรวม 40(1)+40(2)) | `fix(tax-engine): cap combined 40(1) and 40(2) lump-sum expense at 100k` |
| เพิ่ม Unit test เคสต่างๆ | `test(tax-engine): cover 0.5% rule and retirement cap edge cases` |
| ตั้งค่า theme / typography / logo | `feat(ui): add HOW MUCH theme tokens, fonts, and money sticker logo` |
| ทำ UI หน้า First Jobber | `feat(web): build first jobber 4-field form with live tax breakdown` |
| ทำ Scenario Diff / What-If Slider | `feat(web): add scenario diff view and live what-if sliders` |
| เพิ่ม Endpoint บน Bun API | `feat(api): add POST /api/v1/tax-parses with zod boundary validation` |
| ปรับ Prompt / Guardrail LLM | `fix(llm): enforce structured output schema and block tax arithmetic` |
| แยก Logic ออกจาก Component | `refactor(web): extract currency formatting helpers to shared utils` |
| อัปเดตเอกสารสเปกหรือ checklist | `docs(repo): update api error codes in system-design.md` |

---

## 3. กติกาเหล็ก (Save Point & Atomic Commits)

1. **Commit เป็นจังหวะ (Save Point Pattern):**
   ```text
   Implement slice → Test → Verify → Commit → Next slice
   ```
   อย่าดองงานทั้งเฟสไว้ commit ก้อนเดียว ถ้างานถัดไปพังจะได้ `git reset --hard HEAD` กลับมาจุดล่าสุดที่ผ่าน test ได้ทันที
2. **1 Commit = 1 เรื่อง (Atomic):** ห้ามรวม `refactor` หรือการจัด format เข้ากับ `feat` / `fix` ใน commit เดียวกัน
3. **ขนาดพอดีคำ:** เล็งเป้าประมาณ **~100–300 บรรทัด/commit** ถ้าเกิน ~1,000 บรรทัดให้แยกเป็นหลาย commit
4. **Trunk-Based Branching:**
   - ให้ `main` พร้อม deploy เสมอ
   - แตก branch สั้นๆ (1–3 วัน) แล้ว merge กลับ + ลบ branch ทิ้ง
   - รูปแบบชื่อ branch: `feature/<short-desc>`, `fix/<short-desc>`, `chore/<short-desc>`, `refactor/<short-desc>`
5. **ห้าม Commit เด็ดขาด:** `.env`, `.env.local`, `node_modules/`, `dist/`, API Key (`LLM_API_KEY`), secret/token หรือข้อมูลรายได้จริงของผู้ใช้

---

## 4. Pre-Commit Checklist

รันตรวจก่อนกด `git commit` ทุกครั้ง:

```bash
# 1. ดูสิ่งที่จะ commit
git diff --staged

# 2. กันหลุด secret / API key
git diff --staged | grep -iE "password|secret|api_key|token"

# 3. รัน test และ typecheck
bun test
bun run typecheck
```

---

## 5. Change Summary (สำหรับ PR หรือสรุปงานหลังจบ Slice)

```text
CHANGES MADE:
- packages/tax-engine/src/calculate.ts: เพิ่มเงื่อนไขรวมค่าใช้จ่ายเหมา 40(1)+40(2) ไม่เกิน 100k
- packages/tax-engine/tests/calculate.test.ts: เพิ่มเคสทดสอบชนเพดาน 100k

THINGS I DIDN'T TOUCH (intentionally):
- apps/web/src/components/ReceiptCard.tsx: ยังไม่ได้ปรับข้อความ warning

POTENTIAL CONCERNS:
- ต้องตรวจเคส 40(8) หักตามจริงร่วมกับ 40(1) ใน commit ถัดไป
```

---

## 6. Semantic Versioning & Tagging

| Bump | เมื่อไหร่ | ตัวอย่าง |
|---|---|---|
| `MAJOR` (`v2.0.0`) | Breaking change ใน API contract หรือ schema | เปลี่ยนโครงสร้าง response ของ `/api/v1/tax-parses` |
| `MINOR` (`v1.1.0`) | เพิ่มฟีเจอร์ใหม่หรือเพิ่มไฟล์ปีภาษีใหม่แบบ backward-compatible | เพิ่ม `tax_rules_2570.json` หรือโหมด Breakeven |
| `PATCH` (`v1.0.1`) | แก้บั๊กสูตรภาษี, แก้ UI, หรือแก้ข้อมูลกฎเดิม | แก้เงื่อนไขยกเว้นวิธี 0.5% เมื่อภาษี ≤ 5,000 |

### การออก Release Tag
```bash
git tag -a v0.1.0 -m "Release v0.1.0: MVP HOW MUCH Thai tax 2569"
git push origin v0.1.0
```
พร้อมอัปเดต `CHANGELOG.md` โดยจัดหมวด `Added / Changed / Fixed / Deprecated / Removed / Security` ทุกครั้งที่ออกเวอร์ชันใหม่
