// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import ProjectDetailView from "@/components/projects/project-detail-view";

afterEach(cleanup);

const project = {
  id: "p1",
  title: "Bus finder",
  description: "Finds the next bus.",
  tech_stack: [],
  contributors: [{ id: "a", full_name: "Alice", avatar_url: null, bh_id: "BH-1" }],
  contributorCount: 3,
} as unknown as Parameters<typeof ProjectDetailView>[0]["project"];

it("links to code and demo only when the project has them", () => {
  const { container, rerender } = render(<ProjectDetailView project={project} />);
  expect(container.querySelector('a[href="#"]')).toBeNull();
  expect(screen.queryByText("GitHub Repository")).toBeNull();
  expect(screen.queryByText("View Prototype")).toBeNull();

  rerender(<ProjectDetailView project={{ ...project, github_url: "https://github.com/a/b" }} />);
  expect(screen.getByText("GitHub Repository").closest("a")?.href).toBe("https://github.com/a/b");
});

it("counts members who keep their profile private without naming them", () => {
  render(<ProjectDetailView project={project} />);
  expect(screen.getByText("3 Contributors")).toBeTruthy();
  expect(screen.getByText("Alice")).toBeTruthy();
  expect(screen.getByText("2 members keep their profile private.")).toBeTruthy();
});
