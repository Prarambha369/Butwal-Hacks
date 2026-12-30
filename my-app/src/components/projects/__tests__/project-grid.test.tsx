// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ titles: [] as string[], fail: false, event: null as { title: string } | null }));

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/utils/supabase", () => ({
  createClient: () => ({
    from: () => {
      let search = "";
      const query = {
        select: () => query,
        order: () => query,
        ilike: (_column: string, like: string) => {
          search = like.replaceAll("%", "");
          return query;
        },
        then: (done: (answer: unknown) => unknown) =>
          Promise.resolve(
            db.fail
              ? { data: null, error: new Error("offline") }
              : { data: db.titles.filter((title) => title.includes(search)).map((title) => ({ id: title, title, event_id: db.event && "11111111-2222-3333-4444-555555555555", events: db.event })), error: null },
          ).then(done),
      };
      return query;
    },
  }),
}));

import ProjectGrid from "../project-grid";

const load = () => act(() => vi.advanceTimersByTimeAsync(400));
const box = () => screen.queryByPlaceholderText(/Search projects/);

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(db, { titles: [], fail: false, event: null });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("shows no search while there are no projects", async () => {
  render(<ProjectGrid />);
  await load();
  expect(box()).toBeNull();
});

it("keeps the search box when a search without results is cleared", async () => {
  db.titles = ["Alpha"];
  render(<ProjectGrid />);
  await load();
  const input = box()!;
  fireEvent.change(input, { target: { value: "zzz" } });
  await load();
  fireEvent.change(input, { target: { value: "" } });
  expect(box()).toBe(input);
});

it("keeps the controls when the first load fails", async () => {
  db.fail = true;
  render(<ProjectGrid />);
  await load();
  expect(box()).not.toBeNull();
});

it("shows the event title on a card, never its id", async () => {
  Object.assign(db, { titles: ["Alpha"], event: { title: "HackDay Butwal" } });
  render(<ProjectGrid />);
  await load();
  expect(screen.getByText("Event: HackDay Butwal")).toBeTruthy();
  expect(document.body.textContent).not.toContain("11111111-2222");
});

it("shows no event line for a project without an event", async () => {
  db.titles = ["Alpha"];
  render(<ProjectGrid />);
  await load();
  expect(document.body.textContent).not.toMatch(/Event:|Independent Project/);
});
