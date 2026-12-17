export function formatBaht(amount: number): string {
  const rounded = Math.round(amount);
  return `฿${rounded.toLocaleString("th-TH")}`;
}

export function formatNumber(amount: number): string {
  return Math.round(amount).toLocaleString("th-TH");
}

export function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(rate * 100 % 1 === 0 ? 0 : 2)}%`;
}

export const INCOME_TYPE_LABELS: Record<string, string> = {
  INCOME_40_1: "40(1) เงินเดือน / โบนัส",
  INCOME_40_2: "40(2) ฟรีแลนซ์ / รับจ้างทั่วไป",
  INCOME_40_3: "40(3) ค่าลิขสิทธิ์ / กู๊ดวิลล์",
  INCOME_40_4: "40(4) ดอกเบี้ย / เงินปันผล",
  INCOME_40_5: "40(5) ค่าเช่าทรัพย์สิน",
  INCOME_40_6: "40(6) วิชาชีพอิสระ",
  INCOME_40_7: "40(7) รับเหมาก่อสร้าง",
  INCOME_40_8: "40(8) ขายของออนไลน์ / ธุรกิจ",
};
