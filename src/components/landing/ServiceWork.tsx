import { CARE_JOBS } from "@/lib/care/service";

/** 맡는 일 (글 = lib/care/service.ts CARE_JOBS, 내 가게 · 본사 신청 화면이 같이 씀). limit = 앞에서 몇 줄만 */
export function ServiceWork({ className = "", limit }: { className?: string; limit?: number }) {
  return (
    <ul className={`grid grid-cols-2 gap-2.5 md:gap-4 ${className}`}>
      {CARE_JOBS.slice(0, limit).map((j) => (
        <li key={j.name} className="rounded-card border border-line-soft p-4 md:p-6">
          <p className="text-base font-bold md:text-lg">{j.name}</p>
          <p className="mt-1 break-keep text-sm text-body md:text-base">{j.what}</p>
        </li>
      ))}
    </ul>
  );
}
