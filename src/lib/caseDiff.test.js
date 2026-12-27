import { changedCaseKeys } from "./caseDiff";

const a = { step: 1 };
const b = { step: 2 };
const c = { step: 3 };

test("isang case lang ang binago → isang key lang", () => {
  const prev = { "Juan Cruz — Lot 1": a, "Maria Santos": b };
  const next = { ...prev, "Juan Cruz — Lot 1": { step: 9 } };
  expect(changedCaseKeys(prev, next)).toEqual(["Juan Cruz — Lot 1"]);
});

test("bagong case → kasama", () => {
  const prev = { "Juan Cruz": a };
  const next = { ...prev, "Pedro Reyes": c };
  expect(changedCaseKeys(prev, next)).toEqual(["Pedro Reyes"]);
});

test("walang binago → walang isasave", () => {
  const prev = { x: a, y: b };
  expect(changedCaseKeys(prev, { ...prev })).toEqual([]);
});

test("blangkong pangalan → hindi isasave", () => {
  expect(changedCaseKeys({}, { "": a, "   ": b, ok: c })).toEqual(["ok"]);
});

test("775 cases, isa ang binago → isa lang ang write", () => {
  const prev = {};
  for (let i = 0; i < 775; i++) prev[`Client ${i}`] = { i };
  const next = { ...prev, "Client 42": { i: 42, done: true } };
  expect(changedCaseKeys(prev, next)).toEqual(["Client 42"]);
});
