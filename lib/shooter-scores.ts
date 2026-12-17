export const SCORE_STORAGE_KEY = "shooter:scores";
export const MAX_RECORDS = 10;

export type ScoreRecord = {
  score: number;
  at: number; // 기록 시각(ms, Date.now())
};

/** 새 기록을 넣고 점수 내림차순(동점이면 먼저 세운 기록 우선)으로 상위 10개만 남긴다. 0점은 기록하지 않는다. */
export function addRecord(
  records: ScoreRecord[],
  score: number,
  at: number,
): ScoreRecord[] {
  if (score <= 0) return records;
  return [...records, { score, at }]
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, MAX_RECORDS);
}

/** 저장된 JSON을 안전하게 읽는다. 깨진 값은 빈 목록으로 본다. */
export function parseRecords(raw: string | null): ScoreRecord[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter(
        (r): r is ScoreRecord =>
          typeof r?.score === "number" && typeof r?.at === "number",
      )
      .sort((a, b) => b.score - a.score || a.at - b.at)
      .slice(0, MAX_RECORDS);
  } catch {
    return [];
  }
}

export function formatRecordTime(at: number): string {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
