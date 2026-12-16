import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { defineConfig } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, "../src");

/** 사이트의 디자인 토큰(globals.css)을 그대로 쓰는 프로그램 화면 CSS. 쓰지 않는 홍보물 글꼴 줄은 뺀다 */
function styles() {
  return {
    name: "promo-styles",
    async transform(code, id) {
      if (!id.endsWith("/src/style.css")) return null;
      const tokens = (await readFile(path.join(site, "app/globals.css"), "utf8")).split("\n").filter((l) => !l.startsWith("@font-face") && !l.startsWith("@import")).join("\n");
      const css = await compile(`@import "tailwindcss" source(none);\n${tokens}\n${code}`, { base: here, onDependency: () => {} });
      const scanner = new Scanner({ sources: [{ base: path.join(here, "src"), pattern: "**/*", negated: false }, { base: path.join(site, "components/ui"), pattern: "**/*", negated: false }] });
      return css.build(scanner.scan());
    },
  };
}

export default defineConfig({
  root: here,
  resolve: { alias: { "@": site, "next/link": path.join(here, "src/link.tsx") } },
  plugins: [{ ...styles(), enforce: "pre" }],
  build: { outDir: "dist", emptyOutDir: true, target: "chrome150", chunkSizeWarningLimit: 2000 },
});
