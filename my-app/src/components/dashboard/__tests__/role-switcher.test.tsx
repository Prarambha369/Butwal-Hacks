// @vitest-environment happy-dom

import { describe, it, expect, vi, afterEach } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { DashboardRoleSwitcher } from "@/components/dashboard/dashboard-role-switcher";
import { openDashboards } from "@/lib/dashboard-access";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
  useLinkStatus: () => ({ pending: false }),
}));

afterEach(cleanup);

const staff = { role: "maintainer", email: "a@butwalhacks.com", emailVerified: true };
const person = (role: string) => ({ role, email: "a@example.com", emailVerified: true });
const ended = [{ created_at: "2020-01-01", end_date: "2020-01-02" }];

describe("openDashboards", () => {
  it.each([
    ["a hacker", person("hacker"), [], ["hacker"]],
    ["a lead", person("lead"), [], ["hacker"]],
    ["a sponsor", person("sponsor"), [], ["hacker"]],
    ["an organizer", person("organizer"), [], ["hacker", "organizer"]],
    ["an organizer whose window closed", person("organizer"), ended, ["hacker"]],
    ["a verified maintainer", staff, [], ["hacker", "organizer", "maintainer"]],
    ["a maintainer on an unverified address", { ...staff, emailVerified: false }, [], ["hacker"]],
    ["a maintainer on another domain", person("maintainer"), [], ["hacker"]],
  ])("%s", (_name, subject, events, expected) => {
    expect(openDashboards(subject, events)).toEqual(expected);
  });
});

describe("DashboardRoleSwitcher", () => {
  const all = { open: ["hacker", "organizer", "maintainer"] as const, organizerRequest: null };
  const show = (props: Partial<React.ComponentProps<typeof DashboardRoleSwitcher>> = {}) =>
    render(
      <DashboardRoleSwitcher
        current="organizer"
        slugId="BH-1234"
        choices={{ ...all, open: [...all.open] }}
        {...props}
      />,
    );

  it("marks the dashboard that is open and links only to real routes", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: /Organizer dashboard/ }));
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/dashboard/hacker",
      "/dashboard/organizer",
      "/dashboard/maintainer",
    ]);
    expect(screen.getByRole("link", { name: "Organizer" })).toHaveAttribute("aria-current", "page");
    for (const a of links) {
      expect(existsSync(resolve("src/app/(main)", `.${a.getAttribute("href")}`, "page.tsx"))).toBe(true);
    }
  });

  it("closes on Escape and returns focus to the button", () => {
    show();
    const button = screen.getByRole("button");
    fireEvent.click(button);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("shows no switch with a single dashboard, and offers the request form", () => {
    show({ current: "hacker", choices: { open: ["hacker"], organizerRequest: "available" } });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Request organizer access" });
    expect(existsSync(resolve("src/app/(main)", `.${link.getAttribute("href")}`, "page.tsx"))).toBe(true);
  });

  it("says when a request is already waiting", () => {
    show({ current: "hacker", choices: { open: ["hacker"], organizerRequest: "pending" } });
    expect(screen.getByRole("link", { name: "Organizer request waiting" })).toBeInTheDocument();
  });
});
