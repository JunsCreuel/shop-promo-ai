import { describe, expect, it } from "vitest";
import { strayNumber } from "@/components/card-news/cardPage";
import { cleanPost, copyOf, photoOrder, type Block, type Post } from "./blogPost";

const b = (kind: Block["kind"], text: string, photo = 0, scene = ""): Block => ({
  kind,
  text,
  photo,
  scene,
});
const stray = (known: string[]) => (t: string) => strayNumber(t, new Set(known));

describe("블로그 글 (blogPost)", () => {
  it("말하지 않은 숫자가 든 문장만 빼고 나머지 글은 살린다", () => {
    const out = cleanPost(
      {
        titles: ["딸기 케이크 7,500원", "겨울 딸기 99% 할인"],
        blocks: [b("text", "한 조각에 7,500원이에요. 하루 40개만 구워요.\n\n아침마다 만들어요.")],
        tags: ["#딸기 케이크", "딸기케이크"],
      },
      stray(["7500"]),
      0,
    );
    expect(out.titles).toEqual(["딸기 케이크 7,500원"]);
    expect(out.blocks[0].text).toBe("한 조각에 7,500원이에요.\n\n아침마다 만들어요.");
    expect(out.tags).toEqual(["딸기케이크"]);
  });

  it("없는 사진 · 두 번 쓴 사진 · 글이 빠진 소제목을 뺀다", () => {
    const out = cleanPost(
      {
        titles: ["제목"],
        blocks: [
          b("photo", "케이크", 1, "x"),
          b("heading", "가격"),
          b("text", "12345원이에요."),
          b("heading", "위치"),
          b("text", "시장 안이에요."),
          b("photo", "", 1),
          b("photo", "", 9),
          b("photo", "찬물", 0, "a bowl of water"),
        ],
        tags: [],
      },
      stray([]),
      1,
    );
    expect(out.blocks.map((x) => [x.kind, x.text, x.photo, x.scene])).toEqual([
      ["photo", "케이크", 1, ""],
      ["heading", "위치", 0, ""],
      ["text", "시장 안이에요.", 0, ""],
      ["photo", "찬물", 0, "a bowl of water"],
    ]);
  });

  it("복사한 글의 [사진 N] 은 채워진 사진만 차례대로", () => {
    const post: Post = {
      titles: ["제목"],
      blocks: [
        b("photo", "", 3),
        b("text", "가 <나>\n\n다"),
        b("photo", "빈 자리"),
        b("list", "반죽\n굽기"),
        b("photo", "", 1),
      ],
      tags: ["빵"],
    };
    expect([...photoOrder(post)]).toEqual([
      [0, 1],
      [4, 2],
    ]);
    const c = copyOf(post);
    expect(c.plain).toBe("[사진 1]\n\n가 <나>\n\n다\n\n- 반죽\n- 굽기\n\n[사진 2]\n\n#빵");
    expect(c.html).toContain("<p>가 &lt;나&gt;</p><p>다</p>");
  });
});
