import type * as THREE_NS from "three";
import type { Font as OtFont } from "opentype.js";
import {
  SCENE_UNIT,
  type Box,
  type Mat,
  type PropItem,
  type SceneFont,
  type SceneSpec,
  type TextItem,
} from "./spec";

/**
 * 3D 장면 그리기 (손님 브라우저, WebGL). spec.ts 가 정한 장면을 투명 바탕 PNG 한 장으로 만든다.
 * three·opentype 은 처음 그릴 때만 받아 온다 (첫 화면 용량에 넣지 않음). 글꼴은 public/fonts3d 의 윤곽 파일을 쓴다.
 * 그림자는 뒤 벽(투명, 그림자만 받는 판)에 떨어져 배경 그라데이션 위에 그대로 얹힌다.
 * WebGL 이 안 되는 기기면 오류를 던지고, 부르는 쪽이 평면 배치로 대신 그린다.
 */

type T = typeof THREE_NS;
type Lib = {
  THREE: T;
  RoomEnvironment: new () => THREE_NS.Scene;
  RoundedBox: new (
    w: number,
    h: number,
    d: number,
    seg?: number,
    r?: number,
  ) => THREE_NS.BufferGeometry;
  parse: (buf: ArrayBuffer) => OtFont;
};

let lib: Promise<Lib> | null = null;
function load(): Promise<Lib> {
  lib ??= Promise.all([
    import("three"),
    import("three/examples/jsm/environments/RoomEnvironment.js"),
    import("three/examples/jsm/geometries/RoundedBoxGeometry.js"),
    import("opentype.js"),
  ]).then(([THREE, env, box, ot]) => ({
    THREE,
    RoomEnvironment: env.RoomEnvironment as unknown as Lib["RoomEnvironment"],
    RoundedBox: box.RoundedBoxGeometry as unknown as Lib["RoundedBox"],
    parse: (buf) =>
      (
        ot.parse ??
        (ot as unknown as { default: { parse: (b: ArrayBuffer) => OtFont } }).default.parse
      )(buf),
  }));
  return lib;
}

/** 글꼴 윤곽 (한글 묶음 + 영문·숫자 묶음). 한 번 받으면 다시 쓴다 */
const fontCache = new Map<SceneFont, Promise<OtFont[]>>();
function loadFont(L: Lib, key: SceneFont): Promise<OtFont[]> {
  let p = fontCache.get(key);
  if (!p) {
    p = Promise.all(
      ["ko", "la"].map(async (part) =>
        L.parse(await (await fetch(`/fonts3d/${key}-${part}.woff`)).arrayBuffer()),
      ),
    );
    p.catch(() => fontCache.delete(key));
    fontCache.set(key, p);
  }
  return p;
}

let gl: { renderer: THREE_NS.WebGLRenderer; env: THREE_NS.Texture } | null = null;
function renderer(L: Lib) {
  if (gl) return gl;
  const { THREE } = L;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.VSMShadowMap;
  r.setClearColor(0x000000, 0);
  const env = new THREE.PMREMGenerator(r).fromScene(new L.RoomEnvironment(), 0.04).texture;
  gl = { renderer: r, env };
  return gl;
}

function material(THREE: T, color: string, kind: Mat): THREE_NS.Material {
  if (kind === "gloss")
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    });
  if (kind === "metal")
    return new THREE.MeshStandardMaterial({ color, roughness: 0.24, metalness: 1 });
  if (kind === "satin")
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.42,
      sheen: 0.6,
      sheenRoughness: 0.5,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
    });
  // 짙은 글자: 주변 빛이 비쳐 회색으로 뜨지 않게
  if (kind === "ink")
    return new THREE.MeshStandardMaterial({ color, roughness: 1, envMapIntensity: 0.1 });
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62 });
}

/**
 * 입체 글자. 기울여도 글자가 서로 덮이지 않게 글자마다 따로 세우고 자간을 띄운다.
 * 굵은 글꼴은 획을 살짝 가늘게, 모서리 둥글림은 작게, 옆면은 한 단계 어둡게 (2026-11-11 사용자 지시: 글자가 선명하게 보여야).
 */
function text3d(L: Lib, fonts: OtFont[], o: TextItem): THREE_NS.Object3D {
  const { THREE } = L;
  // 둥근 글꼴(bagel·bubble)은 모서리 둥글림을 더 작게 (두께가 얇아져 둥글림이 크면 글자가 뭉개진다)
  const bevel = o.font === "bubble" || o.font === "bagel" ? 0.016 : 0.024;
  const thin = o.font === "heavy" ? 0.012 : o.font === "display" ? 0.005 : 0;
  const track = 0.08;
  const face = material(THREE, o.color, o.mat);
  const side = material(THREE, o.side, "clay");
  const grp = new THREE.Group();
  const box = new THREE.Box3();
  let x = 0;
  for (const ch of o.text) {
    const f = fonts.find((ft) => ft.charToGlyphIndex(ch) > 0) ?? fonts[0];
    const g = f.charToGlyph(ch);
    const k = 1 / f.unitsPerEm;
    if (ch.trim() && g.path.commands.length) {
      const sp = new THREE.ShapePath();
      for (const c of g.path.commands) {
        if (c.type === "M") sp.moveTo(c.x * k, c.y * k);
        else if (c.type === "L") sp.lineTo(c.x * k, c.y * k);
        else if (c.type === "Q") sp.quadraticCurveTo(c.x1 * k, c.y1 * k, c.x * k, c.y * k);
        else if (c.type === "C")
          sp.bezierCurveTo(c.x1 * k, c.y1 * k, c.x2 * k, c.y2 * k, c.x * k, c.y * k);
      }
      const geo = new THREE.ExtrudeGeometry(sp.toShapes(), {
        depth: o.depth,
        curveSegments: 10,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelOffset: -bevel - thin,
        bevelSegments: 4,
      });
      geo.translate(x, 0, 0);
      geo.computeBoundingBox();
      if (geo.boundingBox) box.union(geo.boundingBox);
      grp.add(new THREE.Mesh(geo, [face, side]));
    }
    x += (g.advanceWidth ?? f.unitsPerEm * 0.5) * k + (ch.trim() ? track : 0);
  }
  if (box.isEmpty()) return grp;
  for (const m of grp.children as THREE_NS.Mesh[])
    m.geometry.translate(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -box.min.z);
  grp.scale.setScalar(Math.min(o.w / (box.max.x - box.min.x), o.h / (box.max.y - box.min.y)));
  return grp;
}

/** 소품: 크기 1(지름·높이) 안에 들어가게 만든 뒤 s 배 */
function prop3d(L: Lib, o: PropItem): THREE_NS.Object3D {
  const { THREE } = L;
  const lathe = (pts: number[][], seg = 72) =>
    new THREE.LatheGeometry(
      pts.map(([x, y]) => new THREE.Vector2(x, y)),
      seg,
    );
  /** 모서리가 둥근 원기둥 (세로축) */
  const disc = (r: number, h: number, b = 0.06) => {
    const bb = Math.min(b, r * 0.9, h / 2);
    const p = [[0, -h / 2]];
    for (let i = 0; i <= 8; i++)
      p.push([
        r - bb + Math.cos(-Math.PI / 2 + (i / 8) * (Math.PI / 2)) * bb,
        -h / 2 + bb + Math.sin(-Math.PI / 2 + (i / 8) * (Math.PI / 2)) * bb,
      ]);
    for (let i = 0; i <= 8; i++)
      p.push([
        r - bb + Math.cos((i / 8) * (Math.PI / 2)) * bb,
        h / 2 - bb + Math.sin((i / 8) * (Math.PI / 2)) * bb,
      ]);
    p.push([0, h / 2]);
    return lathe(p);
  };
  const extrude = (shape: THREE_NS.Shape, depth: number, b: number) => {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelOffset: -b,
      bevelSegments: 5,
      curveSegments: 16,
    });
    g.center();
    return g;
  };
  const main = material(THREE, o.color, o.mat);
  const white = material(THREE, "#ffffff", "gloss");
  const two = material(THREE, o.color2 ?? "#ffffff", "gloss");
  const steel = material(THREE, "#cfd4de", "metal");
  const darkM = material(THREE, "#1d2130", "satin");
  const g = new THREE.Group();
  const put = (
    geo: THREE_NS.BufferGeometry,
    m: THREE_NS.Material,
    x = 0,
    y = 0,
    z = 0,
    rot?: [number, number, number],
  ) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    if (rot) mesh.rotation.set(...rot);
    g.add(mesh);
    return mesh;
  };
  /** 소품마다 보기 좋은 기본 기울기 */
  let pose: [number, number, number] = [0, 0, 0];

  switch (o.kind) {
    case "sphere":
      put(new THREE.SphereGeometry(0.5, 48, 32), main);
      break;
    case "torus": {
      const t = Math.max(0.03, (o.t ?? o.s * 0.14) / o.s);
      put(new THREE.TorusGeometry(0.5 - t, t, 32, 96), main);
      break;
    }
    case "capsule":
      put(new THREE.CapsuleGeometry(0.16, 0.68, 16, 32), main);
      break;
    case "disc":
      put(
        disc(0.5, (o.t ?? o.s * 0.12) / o.s, Math.min(0.055, (o.t ?? o.s * 0.12) / o.s / 2.2)),
        main,
      );
      break;
    case "drop": {
      const p: number[][] = [];
      for (let i = 0; i <= 40; i++) {
        const t = (i / 40) * Math.PI;
        p.push([0.37 * Math.sin(t) * Math.pow(Math.sin(t / 2), 1.15) + 0.0001, 0.5 * Math.cos(t)]);
      }
      put(lathe(p.reverse()), main);
      break;
    }
    case "spark": {
      const s = new THREE.Shape();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
        const rr = i % 2 ? 0.17 : 0.5;
        if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      s.closePath();
      put(extrude(s, 0.14, 0.035), main);
      break;
    }
    case "star": {
      const s = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
        const rr = i % 2 ? 0.24 : 0.5;
        if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      s.closePath();
      put(extrude(s, 0.16, 0.05), main);
      break;
    }
    case "heart": {
      const s = new THREE.Shape();
      s.moveTo(0, -0.42);
      s.bezierCurveTo(-0.3, -0.2, -0.5, 0.02, -0.5, 0.2);
      s.bezierCurveTo(-0.5, 0.36, -0.38, 0.46, -0.24, 0.46);
      s.bezierCurveTo(-0.12, 0.46, -0.04, 0.4, 0, 0.3);
      s.bezierCurveTo(0.04, 0.4, 0.12, 0.46, 0.24, 0.46);
      s.bezierCurveTo(0.38, 0.46, 0.5, 0.36, 0.5, 0.2);
      s.bezierCurveTo(0.5, 0.02, 0.3, -0.2, 0, -0.42);
      put(extrude(s, 0.2, 0.08), main);
      break;
    }
    case "pill": {
      // 두 색 캡슐 약
      put(new THREE.CapsuleGeometry(0.17, 0.5, 16, 32), white);
      put(new THREE.SphereGeometry(0.172, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), main, 0, 0.25);
      put(new THREE.CylinderGeometry(0.172, 0.172, 0.25, 32), main, 0, 0.125);
      pose = [0.2, 0, 0.7];
      break;
    }
    case "cross": {
      const a = 0.17;
      const s = new THREE.Shape();
      (
        [
          [-a, 0.5],
          [a, 0.5],
          [a, a],
          [0.5, a],
          [0.5, -a],
          [a, -a],
          [a, -0.5],
          [-a, -0.5],
          [-a, -a],
          [-0.5, -a],
          [-0.5, a],
          [-a, a],
        ] as number[][]
      ).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      s.closePath();
      put(extrude(s, 0.24, 0.05), main);
      pose = [-0.15, 0.35, 0.08];
      break;
    }
    case "jar": {
      // 화장품 크림 통: 흰 몸통 + 색 뚜껑
      put(disc(0.42, 0.46, 0.09), white, 0, -0.14);
      put(disc(0.45, 0.24, 0.07), main, 0, 0.24);
      put(disc(0.3, 0.02, 0.008), two, 0, 0.365);
      pose = [0.5, 0, -0.14];
      break;
    }
    case "polish": {
      // 매니큐어 병
      put(new L.RoundedBox(0.46, 0.5, 0.3, 6, 0.1), two, 0, -0.24);
      put(disc(0.09, 0.1, 0.02), steel, 0, 0.05);
      put(disc(0.115, 0.48, 0.04), main, 0, 0.3);
      pose = [0.15, 0.5, -0.25];
      break;
    }
    case "comb": {
      put(new L.RoundedBox(1, 0.2, 0.09, 6, 0.045), main, 0, 0.2);
      for (let i = 0; i < 11; i++)
        put(new L.RoundedBox(0.045, 0.44, 0.07, 3, 0.02), main, -0.45 + i * 0.09, -0.1);
      pose = [0.1, 0.35, -0.5];
      break;
    }
    case "bowl": {
      // 밥그릇 + 젓가락
      put(
        lathe([
          [0, -0.3],
          [0.24, -0.3],
          [0.27, -0.26],
          [0.5, 0.06],
          [0.5, 0.12],
          [0.46, 0.12],
          [0.24, -0.2],
          [0, -0.22],
        ]),
        two,
      );
      put(
        new THREE.SphereGeometry(0.43, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
        white,
        0,
        0.05,
      ).scale.set(1, 0.5, 1);
      for (const dx of [-0.05, 0.06])
        put(
          new THREE.CylinderGeometry(0.018, 0.022, 1.15, 12),
          material(THREE, "#c98a4b", "satin"),
          dx + 0.05,
          0.3,
          0.2,
          [0.3, 0, 1.15 + dx],
        );
      put(disc(0.26, 0.05, 0.02), two, 0, -0.32);
      pose = [0.55, 0, 0];
      break;
    }
    case "cup": {
      // 커피잔 + 받침
      put(
        lathe([
          [0, -0.32],
          [0.24, -0.32],
          [0.27, -0.29],
          [0.37, 0.26],
          [0.36, 0.3],
          [0.33, 0.27],
          [0.22, -0.26],
          [0, -0.26],
        ]),
        white,
      );
      put(disc(0.325, 0.03, 0.01), material(THREE, "#5a3420", "gloss"), 0, 0.2);
      put(new THREE.TorusGeometry(0.15, 0.045, 20, 48, Math.PI * 1.25), white, 0.36, 0.0, 0, [
        0,
        0,
        -Math.PI * 0.62,
      ]);
      put(disc(0.5, 0.05, 0.022), main, 0, -0.36);
      pose = [0.5, -0.25, 0];
      break;
    }
    case "pencil": {
      put(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 6), main);
      put(new THREE.ConeGeometry(0.1, 0.22, 6), material(THREE, "#e7c59a", "clay"), 0, -0.56, 0, [
        Math.PI,
        0,
        0,
      ]);
      put(new THREE.ConeGeometry(0.036, 0.08, 6), darkM, 0, -0.63, 0, [Math.PI, 0, 0]);
      put(new THREE.CylinderGeometry(0.105, 0.105, 0.1, 24), steel, 0, 0.5);
      put(disc(0.1, 0.14, 0.04), material(THREE, "#ff9aa8", "clay"), 0, 0.62);
      g.scale.setScalar(0.78);
      pose = [0.25, 0.4, -0.75];
      break;
    }
    case "gift": {
      put(new L.RoundedBox(0.72, 0.52, 0.72, 6, 0.05), main, 0, -0.16);
      put(new L.RoundedBox(0.8, 0.18, 0.8, 6, 0.05), main, 0, 0.19);
      put(new L.RoundedBox(0.15, 0.53, 0.735, 3, 0.02), two, 0, -0.16);
      put(new L.RoundedBox(0.735, 0.53, 0.15, 3, 0.02), two, 0, -0.16);
      put(new L.RoundedBox(0.16, 0.19, 0.815, 3, 0.02), two, 0, 0.19);
      put(new L.RoundedBox(0.815, 0.19, 0.16, 3, 0.02), two, 0, 0.19);
      for (const sx of [-1, 1])
        put(new THREE.TorusGeometry(0.11, 0.045, 16, 40), two, sx * 0.12, 0.38, 0, [
          0.2,
          sx * 0.9,
          sx * 0.5,
        ]);
      pose = [0.42, 0.62, 0];
      break;
    }
    case "dumbbell": {
      put(disc(0.073, 1.0, 0.02), steel);
      for (const s of [-1, 1]) {
        put(disc(0.113, 0.08, 0.02), steel, 0, s * 0.347);
        put(disc(0.413, 0.133, 0.053), main, 0, s * 0.48);
        put(disc(0.333, 0.12, 0.053), darkM, 0, s * 0.62);
        put(disc(0.24, 0.107, 0.047), main, 0, s * 0.74);
        put(disc(0.093, 0.093, 0.027), steel, 0, s * 0.84);
      }
      g.scale.setScalar(0.7);
      pose = [0.35, 0.3, -0.98];
      break;
    }
  }
  const holder = new THREE.Group();
  holder.add(g);
  g.rotation.set(...pose);
  holder.scale.setScalar(o.s);
  return holder;
}

/** 물체의 꼭짓점을 카메라로 비춰 화면 픽셀 네모로 (꼭짓점 기준이라 정확, 그림자는 빼고) */
function screenBox(
  THREE: T,
  obj: THREE_NS.Object3D,
  cam: THREE_NS.Camera,
  W: number,
  H: number,
): Box | null {
  obj.updateWorldMatrix(true, true);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const v = new THREE.Vector3();
  obj.traverse((x) => {
    const mesh = x as THREE_NS.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute("position");
    if (!pos) return;
    // 꼭짓점이 많으면 건너뛰며 (네모 크기는 거의 같다)
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).project(cam);
      const px = ((v.x + 1) / 2) * W;
      const py = ((1 - v.y) / 2) * H;
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (py < y0) y0 = py;
      if (py > y1) y1 = py;
    }
  });
  return Number.isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

function dispose(root: THREE_NS.Object3D) {
  root.traverse((x) => {
    const m = x as THREE_NS.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) mt.dispose();
  });
}

/** 이 기기가 3D 를 그릴 수 있는지 (안 되면 부르는 쪽이 예전 방식으로 만든다) */
export function canRender3d(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** 한 번에 한 장씩 (WebGL 화면 하나를 돌려 쓴다) */
let chain: Promise<unknown> = Promise.resolve();

/** 장면을 투명 바탕 PNG(data URL)로. scale 은 화면 픽셀 대비 배율 (기기 한계에 맞춰 줄인다) */
export function renderScene(spec: SceneSpec, scale = 1): Promise<string> {
  return renderSceneBoxes(spec, scale).then((r) => r.src);
}

/**
 * 그림 + 물체마다 화면에서 실제로 차지하는 네모 (spec.items 와 같은 순서, 화면 픽셀).
 * 입체 두께·기울기·원근·실제 글꼴 모양이 다 들어간 값이라 재는 코드(measure.ts)의 어림 네모보다 정확하다.
 */
export function renderSceneBoxes(
  spec: SceneSpec,
  scale = 1,
): Promise<{ src: string; boxes: (Box | null)[] }> {
  const run = async () => {
    const L = await load();
    const { THREE } = L;
    const { renderer: r, env } = renderer(L);
    const need = [...new Set(spec.items.flatMap((i) => (i.kind === "text" ? [i.font] : [])))];
    const fonts = new Map<SceneFont, OtFont[]>(
      await Promise.all(need.map(async (f) => [f, await loadFont(L, f)] as [SceneFont, OtFont[]])),
    );

    const max = Math.min(r.capabilities.maxTextureSize || 4096, 4096);
    const k = Math.min(scale, max / Math.max(spec.w, spec.h));
    r.setSize(Math.round(spec.w * k), Math.round(spec.h * k), false);

    const UW = spec.w / SCENE_UNIT;
    const UH = spec.h / SCENE_UNIT;
    const scene = new THREE.Scene();
    scene.environment = env;
    scene.environmentIntensity = spec.dark ? 0.75 : 0.9;
    r.toneMappingExposure = spec.dark ? 1.08 : 1.02;
    // 가로로 긴 화면에서도 가장자리가 휘어 보이지 않게 긴 렌즈로
    const half = Math.tan(THREE.MathUtils.degToRad(8)) / Math.max(1, UW / UH);
    const dist = UH / 2 / half;
    const cam = new THREE.PerspectiveCamera(
      THREE.MathUtils.radToDeg(Math.atan(half)) * 2,
      UW / UH,
      1,
      dist + 60,
    );
    cam.position.set(0, 0, dist);

    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(-5, 9, 20);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, {
      left: -UW / 2 - 3,
      right: UW / 2 + 3,
      top: UH / 2 + 5,
      bottom: -UH / 2 - 5,
      near: 1,
      far: 70,
    });
    key.shadow.radius = 12;
    key.shadow.blurSamples = 25;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.05;
    scene.add(key);
    const fill = new THREE.DirectionalLight(spec.dark ? 0x9db4ff : 0xffffff, spec.dark ? 0.9 : 0.6);
    fill.position.set(9, -3, 10);
    scene.add(fill);
    if (spec.rim) {
      const rim = new THREE.DirectionalLight(spec.rim, 1.4);
      rim.position.set(6, 6, -4);
      scene.add(rim);
    }
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(UW + 40, UH + 40),
      new THREE.ShadowMaterial({ color: spec.shadow, opacity: spec.shadowOpacity }),
    );
    wall.receiveShadow = true;
    scene.add(wall);

    const objs: THREE_NS.Object3D[] = [];
    for (const o of spec.items) {
      const m = o.kind === "text" ? text3d(L, fonts.get(o.font) ?? [], o) : prop3d(L, o);
      objs.push(m);
      m.position.set(o.x, o.y, o.z);
      if (o.rot) m.rotation.set(...o.rot);
      m.traverse((x) => {
        x.castShadow = true;
        x.receiveShadow = o.kind !== "text";
      });
      scene.add(m);
    }
    r.render(scene, cam);
    const url = r.domElement.toDataURL("image/png");
    const boxes = objs.map((m) => screenBox(THREE, m, cam, spec.w, spec.h));
    dispose(scene);
    key.shadow.map?.dispose();
    return { src: url, boxes };
  };
  const p = chain.then(run, run);
  chain = p.catch(() => undefined);
  return p;
}
