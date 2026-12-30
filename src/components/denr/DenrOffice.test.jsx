import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { DenrContext, DenrStatusCard } from "./DenrOffice";
import { denrItem, inDenr } from "../../lib/denrMonitor";
import { isUntitled } from "../../lib/lra";

const KEY = "Juan Cruz — Lot 1";
const mk = (steps) => ({ caseType: "Subdivision – Tax Declaration Only", trackerSteps: steps });
const show = (data, onSave) => render(
  <DenrContext.Provider value={{ caseStore: { [KEY]: data } }}>
    <DenrStatusCard caseKey={KEY} data={data} item={denrItem(KEY, data)} onSave={onSave} />
  </DenrContext.Provider>);

test("untitled na On Process sa Region → puwede pa ring i-update ang status", async () => {
  const data = mk({ submitted: { done: true }, monitoring: { approvalRemarks: "On Process" } });
  expect(isUntitled(data)).toBe(true);
  expect(denrItem(KEY, data)).toBeNull();
  expect(inDenr(data)).toBe(true);
  const onSave = jest.fn().mockResolvedValue();
  show(data, onSave);
  expect(screen.getByText(/On Process pa/)).toBeTruthy();
  fireEvent.click(screen.getByText("I-update ang status"));
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "FOR SIGNATURE" } });
  fireEvent.click(screen.getByText("I-save"));
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  expect(onSave.mock.calls[0][1]).toMatchObject({ level: "region", status: "FOR SIGNATURE" });
});

test("untitled na hindi pa naipapasa → CENRO muna pa rin", () => {
  const data = mk({ submitted: { done: false } });
  expect(inDenr(data)).toBe(false);
  const onSave = jest.fn();
  show(data, onSave);
  fireEvent.click(screen.getByText("Ilagay sa CENRO"));
  fireEvent.change(screen.getByLabelText("Nasaan ngayon"), { target: { value: "region" } });
  fireEvent.click(screen.getByText("I-save"));
  expect(screen.getByRole("alert").textContent).toMatch(/CENRO muna/);
  expect(onSave).not.toHaveBeenCalled();
});

test("nasa LRA → wala sa DENR", () => {
  expect(inDenr({ ...mk({ submitted: { done: true } }), lra: { filed: "2026-12-01" } })).toBe(false);
});
