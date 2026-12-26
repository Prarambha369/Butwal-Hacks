"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import DashboardSidebar from "@/components/dashboard-sidebar";
import MaintainerSidebar from "@/components/maintainer-sidebar";
import { roleConfig, type NavLink } from "@/components/sidebar-config";
import type { Role } from "@/lib/supabase-types";
import type { DashboardChoices } from "@/lib/dashboard-choices";
import { DeniedNotice } from "@/components/dashboard/shell/denied-notice";
import type { SlimProfile } from "@/components/sidebar-config";

/**
 * The shared dashboard chrome.
 *
 * All three role dashboards previously repeated the same flex row, sidebar
 * props and `max-w-7xl mx-auto` main element inline, which is why the rail
 * width, padding and mobile behaviour had drifted apart between them. This
 * owns that arrangement once.
 *
 * The sidebar keeps its own widgets (role switcher, onboarding progress, skill
 * tree, org switcher) -- the redesign changes the layout around them, not the
 * functionality inside. Its private mobile toggle is suppressed here because
 * the shell owns the hamburger, so two triggers would fight over one drawer.
 *
 * There is no dashboard top bar: search and the account menu are in the site's
 * main bar, which every dashboard page has, and `/` opens the page palette.
 */
export function DashboardShell({
  role,
  slugId,
  links,
  onboardingProfile,
  onboardingProjectCount,
  choices,
  children,
}: {
  choices: DashboardChoices;
  role: Role;
  slugId: string;
  links: NavLink[];
  onboardingProfile?: SlimProfile | null;
  onboardingProjectCount?: number;
  children: React.ReactNode;
}) {
  const [navOpen, setNavOpen] = useState(false);
  const config = roleConfig[role];

  // The trap must be the drawer, not the shell row. Trapping the row meant Tab
  // walked out of the open drawer and into the menu row and <main> behind the
  // scrim -- the one thing the trap exists to prevent. So the ref goes on the
  // drawer container, which holds the sidebar and the close button and nothing
  // else.
  const drawerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(drawerRef, navOpen);

  // Escape closes the drawer. Without it the overlay is a keyboard trap in the
  // other direction: focus is contained by the trap, and the only way out is
  // the close button, which you have to Tab to.
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  // The maintainer dashboard has its own rail: a moderation console with grouped
  // links and a docs link. Chosen here by role, so the server layout hands over
  // no element or function.
  const renderSidebar = (open: boolean) =>
    role === "maintainer" ? (
      <MaintainerSidebar
        slugId={slugId}
        links={links}
        choices={choices}
        mobileOpen={open}
        onNavigate={() => setNavOpen(false)}
      />
    ) : (
      <DashboardSidebar
        role={role}
        slugId={slugId}
        links={links}
        onboardingProfile={onboardingProfile}
        onboardingProjectCount={onboardingProjectCount}
        choices={choices}
        mobileOpen={open}
        onNavigate={() => setNavOpen(false)}
      />
    );

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Exactly one sidebar, in one container, both always mounted on the
          default DashboardSidebar path. The container is the drawer when open
          and the rail column when closed. Nothing is swapped: a swap unmounts,
          and the default DashboardSidebar mounts the role-widget set
          (role switcher, onboarding progress, org switcher), so every open
          would re-run those widgets and the profiles query. Two live sidebars --
          the original version -- ran both on every open. The maintainer
          rail goes through the same single container.

          This container is also the focus trap and the dialog. The sidebar
          inside it carries no positioning of its own, so it fills the drawer
          instead of escaping it to the viewport. */}
      <div
        ref={drawerRef}
        className={cn(
          "flex",
          navOpen
            ? "fixed inset-y-0 left-0 z-50 w-64 shadow-xl"
            : "hidden md:flex md:flex-shrink-0",
        )}
        role={navOpen ? "dialog" : undefined}
        aria-modal={navOpen ? true : undefined}
        aria-label={navOpen ? "Site navigation" : undefined}
      >
        {renderSidebar(navOpen)}
        {navOpen ? (
          <button
            type="button"
            onClick={() => setNavOpen(false)}
            aria-label="Close navigation"
            className="absolute right-2 top-2 rounded-lg bg-surface p-2 text-secondary shadow-sm hover:bg-surface-hover bh-touch-manipulation"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones only: from md up the rail shows both the links and the BH-ID. */}
        <div className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 md:hidden">
          <button
            type="button"
            onClick={() => setNavOpen(true)}
            className="-ml-2 flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-sm font-medium text-secondary hover:bg-surface-hover hover:text-primary bh-touch-manipulation"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            Dashboard menu
          </button>
          <span className="truncate font-mono text-xs text-muted-foreground">{slugId}</span>
        </div>
        <main
          className={cn(
            "flex-1 px-4 py-6 md:px-6 lg:px-8",
            "bh-overscroll-none pb-20 md:pb-10",
          )}
        >
          <div className="mx-auto w-full max-w-7xl">
            <Suspense>
              <DeniedNotice />
            </Suspense>
            {children}
          </div>
        </main>
      </div>

      {/* Presentational, not a control. As a <button> this was a second element
          named "Close navigation", so a screen reader announced two identical
          buttons for one action -- and a scrim is not where a keyboard or AT
          user aims. The X button and Escape cover that. It sits outside the trap
          on purpose: it is a pointer affordance, and it is not focusable. */}
      {navOpen ? (
        <div
          aria-hidden="true"
          onClick={() => setNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 bh-touch-manipulation"
        />
      ) : null}

      {/* Keep the role in the DOM for the active-nav tint used by children. */}
      <span className="sr-only" data-dashboard-role={role}>
        {config.badgeText}
      </span>
    </div>
  );
}
