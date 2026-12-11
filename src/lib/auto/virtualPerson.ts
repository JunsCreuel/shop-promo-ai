import sharp from "sharp";

/**
 * 그림 속 지어낸 사람 옆의 "가상인물" 표시 (공정위 추천 · 보증 심사지침 2026-06-01, 2026-12-04 대표 "둘 다 추천대로" — 병원만 → 모든 업종).
 * 그림 AI 에게 적게 하면 빠뜨리거나 사람 없는 그림에도 적어서, 글자 읽기가 사람을 본 그림에만 서버가 찍는다 (다시 그리지 않음).
 */
export const VIRTUAL_PERSON = "가상인물";
/** 얼굴(안 보이면 몸) 자리: 왼쪽 · 위 · 오른쪽 · 아래, 그림 크기의 % */
export type PersonBox = readonly [number, number, number, number];

/** 흰 글자 그림 (서버에 한글 글꼴이 없어서) */
const MARK =
  "iVBORw0KGgoAAAANSUhEUgAAAPgAAAA9BAMAAABy2rk/AAAAMFBMVEVMaXH////////////////////////////////////////////////////////////6w4mEAAAAD3RSTlMAqy+IFpq7QvHgCGXLdlSFUjHmAAAACXBIWXMAAAsTAAALEwEAmpwYAAAE6klEQVRYw8WZX4gbRRzHp5uNoQkWg1J8ka4++Acfqh4+ltteryKiWLCiiHCKEkQfEk/hKqUWUbCF0vREFAuaiKIVK42iWChSUQQRJSdYqhxy91YV7BGvTXdteuPM7MzO383ubK7n7yFkZ3bmM3+/8/vNAmCwrdVqdQ4k2/UovzMkH7ybUsEw2wwhvGpI/l6Uv2NYBcfkCn57S7O3beAba7XHh8HLN037ifBxqNmyDbwJYZgMdz9F+fBb7/+Auw9HNQ4atvDS75L9kgP+B6uy51vCi3LqOXu4UMNro8H/tYdv4qUDLwl+9VhstyfCD1nDC2Lx15PgDf5YSoQ/lggPEuBLuFh//m+y6vojwW8zw3GWGV5uYSYa7vKv+KXOKPCOEe7iLN8Iv5I1GZSadNqyw93J2Loo1TPCHSiWl+Dr0cN5nr5iBZe7F5pFhndPg+OXD/NB7OWEb2BldfgVGP61Eb6AHuZ464Oc8oobftEMvx8XuCDC96OjaZbtcrYa6vR/Dvh6KnAG+DjfRhQeJ3QFBWDjmwO+xIZWg5ebUFxxEhxlDdh7J1HiYj54nc2eBi+I8qXD+2LzO7ngTryXNTilDdqXDV5gi12DExGDPFGCt9KH/dYTmn2mwO+OF7QK/wCTcAN67Rj+Rq1We4JNFh0RMEVV6liKE6jbVLyVVTjOWb4Zt+BJfZ9P0d7SUSANsYY78bGgwon6H67g37ChwZfoUUhVagDywLGIhe0YHuxDRh7LxFnwSBfheU+FH2GCDsBH6O8lBV4bYhx+kleyma1JAr8XRsq3DjK6BC/GDgxp5SsKvAkTjTsITpOrtwSvNOmhEo0ADDsynEzXQfzvLsjSs8G5g3BUkDAR7tTjbUmlpqF4MmQXP+OXn8OcwM/T83F+LItwJ+puhDoOo0mV4UejdyPKBZCj5xVRPgV4UdQjpxtRZbjbEuqbAzl6viQeHBg+iwLNapsOKgtJP2kSiVVc51t4fZc0v70qGAaKz8y5aIp6K+5zPNGvxpztZDUrcLce92XRGDQY/W9uu3DRH4yx2jgMPSE0bxjCpQob+J0gB3wD7njoG+EF+EhqfP4x6Xt4B8gDxwIjDK4sr6czXA64e+58YN5Lis9fPBsZnhj694ziKyxmvpnYhgKuRYubia6+0vvygrmYei3i7v5qbMuJ5zOcExbwF6C4nZLgHz5Kt+yBh9qrB38PKh03wp8V1OIlTx0T5Jt8mQde6qodN8FvlIr2FHpJ0GYbuEuOaWGpJ4dLUFOyUeHHo3PSGw7fpBbeYQN/f1KyiRi+ALlvlggvpri+KXBDQNrnA7qcchVGjp3gOnTPV57Yc60UvRjhpZmZGS8DHKtb2EiB40kL/2Je/J+Q+4xmuGJP7ZONw5GuX5NyCUg8pad5DFFnEWVG+JB9vuudtBtIPDWBoCxHFF0YAe74afCiUndRXSb54el3ryqssJZwHkJGtk6VmcsJr0AaAAr5K5bw6Rtkywx3hTtdvEhaLDIR4T1ZxibvkeFtAHJ+5sDqGjAnyZnS9LVkcIwHqwUn4TGcnUdjt/tn4i0GviX8R8W+yQyvaFWvAEu4av9k/8yxoJbtrCG81JKLvgnWEA62STHXy+01hYP7hBp+UgXZHdNtyyrCgfvF91E89t3ntl8oTz2o286kl7ejTNO30omZs2emfbBq9h+WnER2lO6oNAAAAABJRU5ErkJggg==";

/** 사람 가까이의 양옆 가장자리에서 가장 잔잔한 자리에 작게 찍는다 (글 · 얼굴을 피함) */
export async function stampVirtualPerson(jpg: Buffer, box: PersonBox): Promise<Buffer> {
  const { width = 0, height = 0 } = await sharp(jpg).metadata();
  const h = Math.round(Math.sqrt(width * height) * 0.016);
  const mark = await sharp(Buffer.from(MARK, "base64"))
    .resize({ height: h })
    .png()
    .toBuffer({ resolveWithObject: true });
  // 글자 높이가 8px 이 되게 줄인 흑백 그림에서 자리를 고른다
  const k = 8 / h;
  const small = await sharp(jpg)
    .resize({ width: Math.round(width * k) })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [W, H, ch] = [small.info.width, small.info.height, small.info.channels];
  const [w, pad] = [Math.ceil(mark.info.width * k), 9];
  let best = { cost: Infinity, x: pad, y: pad, light: 0 };
  for (const x of [pad + 4, W - w - pad - 4])
    for (let y = pad + 4; y + 8 + pad + 4 <= H; y += 3) {
      let [n, sum, sq] = [0, 0, 0];
      for (let j = y - pad; j < y + 8 + pad; j++)
        for (let i = x - pad; i < x + w + pad; i++) {
          const v = small.data[(j * W + i) * ch];
          n++;
          sum += v;
          sq += v * v;
        }
      const mean = sum / n;
      const rough = Math.sqrt(Math.max(0, sq / n - mean * mean));
      const [l, t, r, b] = [(x / W) * 100, (y / H) * 100, ((x + w) / W) * 100, ((y + 8) / H) * 100];
      const gap = Math.hypot(
        Math.max(0, box[0] - r, l - box[2]),
        Math.max(0, box[1] - b, t - box[3]),
      );
      const cost = Math.max(0, rough - 5) * 20 + (gap < 2 ? 100 : gap);
      if (cost < best.cost) best = { cost, x, y, light: mean };
    }
  const ink =
    best.light > 140 ? await sharp(mark.data).negate({ alpha: false }).png().toBuffer() : mark.data;
  return sharp(jpg)
    .composite([{ input: ink, left: Math.round(best.x / k), top: Math.round(best.y / k) }])
    .jpeg({ quality: 90 })
    .toBuffer();
}
