/** 매장판 한 곳 (본사 캠페인 시안 → 매장마다 띠에 들어갈 글). 화면 · 서버가 같이 쓴다 */
export type StoreInfo = { name: string; phone: string; address: string };

export const STORES_MAX = 30;
const clip = (s: string, n: number) => s.replace(/\s+/g, " ").trim().slice(0, n);

/** 띠 둘째 줄 = 전화 · 주소 */
export function storeLine(s: Pick<StoreInfo, "phone" | "address">): string {
  return [s.phone, s.address].filter(Boolean).join("  ·  ");
}

/**
 * 붙여 넣은 매장 목록 → 매장들. 한 줄에 한 곳, "이름 / 전화 / 주소" (탭 · 쉼표도 됨). 이름 없는 줄은 뺀다.
 * 엑셀에서 세 칸을 복사해 붙이면 탭으로 나뉘어 들어온다.
 */
export function parseStores(text: string): StoreInfo[] {
  return text
    .split(/\r?\n/)
    .map((line) =>
      (line.includes("\t")
        ? line.split("\t")
        : line.includes("/")
          ? line.split("/")
          : line.split(",")
      ).map((x) => x.trim()),
    )
    .map(([name = "", phone = "", ...rest]) => ({
      name: clip(name, 30),
      phone: clip(phone, 20),
      address: clip(rest.filter(Boolean).join(" "), 60),
    }))
    .filter((s) => s.name)
    .slice(0, STORES_MAX);
}
