import { useEffect, useRef, useState } from "react";

/** 초마다 이만큼의 크기를 잰다 */
const RATE = 40;
/** 파일마다 잰 소리 크기 0~1. 소리가 없으면 빈 목록 */
export type Waves = ReadonlyMap<string, readonly number[]>;

async function read(url: string): Promise<number[]> {
  const mixed = await fetch(url)
    .then((r) => r.arrayBuffer())
    .then((b) => new OfflineAudioContext(1, 8000, 8000).decodeAudioData(b))
    .catch(() => null);
  if (!mixed) return [];
  const d = mixed.getChannelData(0);
  const size = Math.round(mixed.sampleRate / RATE);
  const out: number[] = [];
  for (let at = 0; at + size <= d.length; at += size) {
    let top = 0;
    for (let i = at; i < at + size; i++) top = Math.max(top, Math.abs(d[i]));
    out.push(top);
  }
  return out.some((v) => v > 0.004) ? out : [];
}

export function useWaves(urls: readonly string[]): Waves {
  const [waves, setWaves] = useState<Waves>(new Map());
  const asked = useRef(new Set<string>());
  const key = urls.join("|");
  useEffect(() => {
    for (const url of key ? key.split("|") : []) {
      if (asked.current.has(url)) continue;
      asked.current.add(url);
      void read(url).then((w) => setWaves((all) => new Map(all).set(url, w)));
    }
  }, [key]);
  return waves;
}

/** 실제로 잰 소리만 그린다 */
export function Wave({ wave, from, seconds, volume, loop, className }: { wave: readonly number[] | undefined; from: number; seconds: number; volume: number; loop?: boolean; className?: string }) {
  if (!wave?.length) return null;
  const count = Math.max(2, Math.min(400, Math.round(seconds * RATE)));
  const at = (i: number) => {
    const n = Math.floor((from + (i / count) * seconds) * RATE);
    return (wave[loop ? n % wave.length : n] ?? 0) * volume;
  };
  const tall = Array.from({ length: count }, (_, i) => Math.max(0.03, Math.min(1, at(i))));
  return (
    <svg data-wave aria-hidden viewBox={`0 0 ${count} 2`} preserveAspectRatio="none" className={className}>
      <path fill="currentColor" d={`M0 1 ${tall.map((v, i) => `L${i} ${1 - v}L${i + 1} ${1 - v}`).join("")}L${count} 1${[...tall].reverse().map((v, k) => `L${count - k} ${1 + v}L${count - k - 1} ${1 + v}`).join("")}Z`} />
    </svg>
  );
}
