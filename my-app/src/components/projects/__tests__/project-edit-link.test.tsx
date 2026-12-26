// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/actions/projects", () => ({ getPaginatedProjects: vi.fn(), deleteProject: vi.fn() }));
vi.mock("@/components/dashboard/github-sync-button", () => ({ default: () => null }));

import ProjectQuickView from "../project-quick-view";
import ProjectsViewWrapper from "../projects-view-wrapper";

const project = {
  id: "p1", title: "Site", description: null, tech_stack: [], category: null,
  created_at: "2026-01-01T00:00:00Z", profile_name: "Asha Gurung", profile_initials: "AG",
};
const editLinks = () => screen.queryAllByRole("link", { name: /edit/i }).map((a) => a.getAttribute("href"));
afterEach(cleanup);

// The edit page answers "not found" to anyone but the owner, and the server refuses their delete.
it.each([
  [true, ["/dashboard/projects/p1/edit"]],
  [false, []],
])("offers Edit and Delete only on your own project (own: %s)", (is_own, expected) => {
  render(<ProjectQuickView project={{ ...project, is_own }} onClose={() => {}} />);
  expect(editLinks()).toEqual(expected);
  cleanup();

  render(<ProjectsViewWrapper initialProjects={[{ ...project, is_own }]} initialTotalCount={1} />);
  fireEvent.click(screen.getByRole("button", { name: "Grid" }));
  expect(editLinks()).toEqual(expected);
  expect(screen.queryAllByRole("button", { name: /delete/i })).toHaveLength(is_own ? 1 : 0);
});
