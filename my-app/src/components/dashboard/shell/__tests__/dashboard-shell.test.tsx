// @vitest-environment happy-dom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DashboardShell } from "@/components/dashboard/shell/dashboard-shell";
import { hackerNav, maintainerNav, organizerNav } from "@/lib/dashboard-nav";
import { SITE_URL } from "@/lib/constants";

/**
 * The dashboard shell's mobile drawer.
 *
 * Three defects here were silent -- the page rendered, it just rendered wrong
 * or trapped the keyboard the wrong way -- and two of them were introduced by
 * fixing the other. So these tests assert on mount counts and DOM containment,
 * not on whether anything is visible.
 */

// Count MOUNTS, not renders. Calling the spy from the component body counts
// re-renders too, and React re-invokes a body on every prop change -- so a
// body-level counter cannot tell "remounted" from "re-rendered", which is
// precisely the distinction these tests exist to make. An effect with an empty
// dependency array fires once per mount and never again.
const skillTreeMounts = vi.fn();
const orgSwitcherMounts = vi.fn();

vi.mock("@/components/skills/skill-tree-widget", async () => {
  const { useEffect } = await import("react");
  // Named declaration, not an arrow: react-hooks does not treat an anonymous
  // function assigned to a property as a component, and errors on the hook.
  function SkillTreeWidget() {
    useEffect(() => {
      skillTreeMounts();
    }, []);
    return <div data-testid="skill-tree" />;
  }
  return { default: SkillTreeWidget };
});

vi.mock("@/components/org-switcher", async () => {
  const { useEffect } = await import("react");
  function OrgSwitcher() {
    useEffect(() => {
      orgSwitcherMounts();
    }, []);
    return <div data-testid="org-switcher" />;
  }
  return { OrgSwitcher };
});

// next/navigation is not available outside the App Router, and the sidebar
// reads usePathname() for its active-link state.
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/hacker",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));

const links = [
  { href: "/dashboard/hacker", label: "Overview", icon: <span /> },
  { href: "/dashboard/hacker/skills", label: "Skills", icon: <span /> },
];

function renderShell() {
  return render(
    <DashboardShell choices={{ open: ["hacker"], organizerRequest: null }} role="hacker" slugId="BH-1234" links={links}>
      <p>page content</p>
    </DashboardShell>,
  );
}

function openButton() {
  return screen.getByRole("button", { name: "Dashboard menu" });
}
function closeButton() {
  return screen.getByRole("button", { name: /close navigation/i });
}

beforeEach(() => {
  skillTreeMounts.mockClear();
  orgSwitcherMounts.mockClear();
});
afterEach(cleanup);

describe("DashboardShell chrome", () => {
  it("adds no second search or account area under the site's main bar", () => {
    renderShell();
    expect(screen.queryByRole("button", { name: /search/i })).toBeNull();
    // The old bar drew the first two letters of the BH-ID as if they were initials.
    expect(screen.queryByText("BH")).toBeNull();
    expect(screen.queryByRole("banner")).toBeNull();
  });

  it.each(["hacker", "organizer", "maintainer"] as const)("shows the BH-ID in the %s rail and in the phone menu row", (role) => {
    render(
      <DashboardShell choices={{ open: ["hacker"], organizerRequest: null }} role={role} slugId="BH-1234" links={links}>
        <p>page content</p>
      </DashboardShell>,
    );
    const menuRow = openButton().parentElement!;
    expect(menuRow).toHaveTextContent("BH-1234");
    expect(menuRow).toHaveClass("md:hidden");
    expect(within(screen.getByRole("complementary")).getByText("BH-1234")).toBeInTheDocument();
  });
});

describe("side menu links", () => {
  // Every address with its own page.tsx, without the (group) folders. The
  // dashboard's catch-all keeps its [...missing] name here, so it matches nothing.
  const pages = new Set(
    readdirSync(join(process.cwd(), "src/app"), { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith("/page.tsx"))
      .map((file) => `/${dirname(file).split("/").filter((part) => !part.startsWith("(")).join("/")}`),
  );

  it.each([
    ["hacker", hackerNav],
    ["organizer", organizerNav],
    ["maintainer", maintainerNav],
  ] as const)("every link in the %s menu has a page", (role, nav) => {
    render(
      <DashboardShell
        choices={{ open: ["hacker"], organizerRequest: "available" }}
        role={role}
        slugId="BH-1234"
        links={nav}
        onboardingProfile={role === "hacker" ? { full_name: null, bio: null, socials: null } : undefined}
      >
        <p>page content</p>
      </DashboardShell>,
    );
    const menuLinks = screen.getAllByRole<HTMLAnchorElement>("link");
    expect(menuLinks.length).toBeGreaterThan(nav.length);
    const dead = menuLinks
      .map((link) => new URL(link.getAttribute("href")!, SITE_URL).pathname)
      .filter((path) => !pages.has(path));
    expect(dead).toEqual([]);

    const help = screen.getByRole("link", { name: /Help & Docs/ });
    expect(help).toHaveAttribute("href", `${SITE_URL}/learn`);
    expect(help).toHaveAttribute("target", "_blank");
    expect(help).toHaveAttribute("rel", "noopener");
  });
});

describe("DashboardShell sidebar mounting", () => {
  it("puts the maintainer rail in the drawer for the maintainer role", () => {
    render(
      <DashboardShell
        choices={{ open: ["hacker", "maintainer"], organizerRequest: null }}
        role="maintainer"
        slugId="BH-9999"
        links={links}
      >
        <p>page content</p>
      </DashboardShell>,
    );

    fireEvent.click(openButton());
    const drawer = screen.getByRole("dialog", { name: /navigation/i });
    expect(drawer.contains(screen.getByRole("complementary", { name: "Maintainer navigation" }))).toBe(true);
  });

  it("does not double-fetch when the drawer opens and closes repeatedly", () => {
    // Two live sidebars -- rail plus drawer body -- meant every drawer open ran
    // getSkillTreeSummary() and the profiles query twice.
    renderShell();
    const baseline = skillTreeMounts.mock.calls.length;

    for (let i = 0; i < 3; i++) {
      fireEvent.click(openButton());
      fireEvent.click(closeButton());
    }

    // Not "not doubled" but "not remounted at all": the data behind
    // SkillTreeWidget and OrgSwitcher does not change when a drawer opens, and
    // swapping two subtrees re-fetches it on every single toggle.
    expect(skillTreeMounts.mock.calls.length).toBe(baseline);
    expect(orgSwitcherMounts.mock.calls.length).toBe(1);
  });

  it("keeps the sidebar mounted across an open/close cycle", () => {
    renderShell();
    const afterMount = skillTreeMounts.mock.calls.length;
    fireEvent.click(openButton());
    fireEvent.click(closeButton());
    expect(skillTreeMounts).toHaveBeenCalledTimes(afterMount);
  });

  it("has exactly one control named \"close navigation\"", () => {
    // The scrim used to be a <button> with this same name, so a screen reader
    // announced two identical buttons for one action.
    renderShell();
    fireEvent.click(openButton());
    expect(screen.getAllByRole("button", { name: /close navigation/i })).toHaveLength(1);
  });
});

describe("DashboardShell drawer accessibility", () => {
  it("exposes the drawer as a modal dialog only while it is open", () => {
    // Asserting on `navigation` here would be vacuous: SidebarNav renders a
    // navigation landmark in both states, so that version of this test passed
    // with no dialog semantics at all. Check role and modality instead.
    renderShell();
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(openButton());

    const dialog = screen.getByRole("dialog", { name: /navigation/i });
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("cycles Tab within the drawer instead of letting it reach the page behind it", () => {
    // Trapping the outer shell row instead of the drawer passed a containment
    // assertion while letting Tab walk into the menu row and <main> behind the
    // scrim -- the one thing a modal must not do. A containment check cannot
    // see the difference, because moving a ref does not move any DOM, so this
    // asserts the trap's actual behaviour instead.
    //
    // useFocusTrap wraps only when focus sits on the LAST focusable of ITS
    // container. So focusing the drawer's last control and pressing Tab must
    // return to the drawer's first. If the trap were on the shell row, the
    // row's last focusable would be somewhere down in <main>, no wrap would
    // occur, and focus would be left sitting on a control behind the scrim.
    renderShell();
    fireEvent.click(openButton());

    const dialog = screen.getByRole("dialog", { name: /navigation/i });
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    expect(focusables.length).toBeGreaterThan(1);

    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    last.focus();
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(first);

    // And backwards from the first, for Shift+Tab.
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("puts initial focus inside the drawer and keeps page controls out of it", () => {
    renderShell();
    fireEvent.click(openButton());

    const dialog = screen.getByRole("dialog", { name: /navigation/i });
    // The hamburger is the control that opened the drawer; leaving focus there
    // means the first Tab walks forward from the scrim into the page.
    expect(dialog.contains(openButton())).toBe(false);
    expect(dialog.contains(screen.getByRole("main"))).toBe(false);
    expect(dialog.contains(document.activeElement as HTMLElement)).toBe(true);
  });

  it("closes on Escape", () => {
    renderShell();
    expect(closeButton).toBeDefined();
    fireEvent.click(openButton());
    expect(closeButton()).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("button", { name: /close navigation/i })).toBeNull();
  });
});
