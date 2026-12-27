// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ titles: [] as string[], fail: false }));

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
              : { data: db.titles.filter((title) => title.includes(search)).map((title) => ({ id: title, title })), error: null },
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
  Object.assign(db, { titles: [], fail: false });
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
