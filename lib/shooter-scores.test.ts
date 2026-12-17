import { expect, test } from "vitest";

import {
  MAX_RECORDS,
  addRecord,
  formatRecordTime,
  parseRecords,
} from "@/lib/shooter-scores";

test("점수 내림차순으로 정렬한다", () => {
  let r = addRecord([], 30, 1);
  r = addRecord(r, 90, 2);
  r = addRecord(r, 50, 3);
  expect(r.map((x) => x.score)).toEqual([90, 50, 30]);
});

test("상위 10개만 남기고 낮은 점수는 밀려난다", () => {
  let r = addRecord([], 1, 0);
  for (let i = 2; i <= 12; i++) r = addRecord(r, i * 10, i);
  expect(r).toHaveLength(MAX_RECORDS);
  expect(r[0].score).toBe(120);
  expect(r.some((x) => x.score === 1)).toBe(false);
});

test("동점이면 먼저 기록한 쪽이 위에 온다", () => {
  let r = addRecord([], 40, 200);
  r = addRecord(r, 40, 100);
  expect(r.map((x) => x.at)).toEqual([100, 200]);
});

test("0점은 기록하지 않는다", () => {
  expect(addRecord([], 0, 1)).toEqual([]);
});

test("깨진 저장값은 빈 목록으로 읽는다", () => {
  expect(parseRecords(null)).toEqual([]);
  expect(parseRecords("not json")).toEqual([]);
  expect(parseRecords('{"a":1}')).toEqual([]);
  expect(parseRecords('[{"score":5,"at":1},{"x":1}]')).toEqual([
    { score: 5, at: 1 },
  ]);
});

test("기록 시각을 분 단위 문자열로 보여 준다", () => {
  expect(formatRecordTime(new Date(2026, 11, 17, 9, 5).getTime())).toBe(
    "2026-12-17 09:05",
  );
});
