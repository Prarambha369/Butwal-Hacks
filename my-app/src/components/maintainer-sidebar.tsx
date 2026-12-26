"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HelpCircle, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { SITE_URL } from "@/lib/constants";
import { sectionGroups } from "@/lib/dashboard-nav";
import type { DashboardChoices } from "@/lib/dashboard-choices";
import { DashboardRoleSwitcher } from "@/components/dashboard/dashboard-role-switcher";

interface NavLink {
  href: string;
  label: string;
  icon: React.ReactNode;
  section?: string;
}

interface MaintainerSidebarProps {
  slugId: string;
  links: NavLink[];
  choices: DashboardChoices;
  /**
   * Drawer state owned by DashboardShell, which renders the hamburger.
   * This rail previously had no small-screen affordance at all -- a fixed
   * w-56 column and nothing to open it with -- so a maintainer on a phone had
   * no navigation to the eleven admin surfaces.
   */
  mobileOpen?: boolean;
  onNavigate?: () => void;
}

export default function MaintainerSidebar({
  slugId,
  links,
  choices,
  mobileOpen = false,
  onNavigate,
}: MaintainerSidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "flex flex-col bg-surface border-r border-border",
        // Inside the shell's drawer this is the drawer's body, so it fills the
        // drawer rather than being a viewport-height rail: `min-h-dvh` there
        // would outgrow the drawer and push its own footer out of reach. The
        // shell's container owns positioning and the focus trap.
        mobileOpen ? "h-full w-full" : "hidden md:flex min-h-dvh w-56 flex-shrink-0",
      )}
      aria-label="Maintainer navigation"
    >
      {/* Profile header with role switcher */}
      <div className="border-b border-border">
        <DashboardRoleSwitcher current="maintainer" slugId={slugId} choices={choices} />
      </div>

      {/* Navigation, grouped by the section labels from dashboard-nav.ts */}
      <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
        {sectionGroups(links).map((group) => (
          <div key={group.label ?? "ungrouped"} className="space-y-1">
            {group.label && (
              <p className="px-3 pt-3 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {group.label}
              </p>
            )}
            {group.items.map((link) => {
          // Prefix match, so /dashboard/maintainer/users keeps Users lit while
          // nested routes are open. Except for the section root, which is a
          // prefix of every one of its own children -- without this,
          // "Command Center" is highlighted on all eleven admin pages at once,
          // alongside whichever page you are actually on. sidebar-nav.tsx
          // excludes the same four index routes for the same reason.
          const isSectionRoot = link.href === "/dashboard/maintainer";
          const isActive =
            pathname === link.href ||
            (!isSectionRoot && pathname.startsWith(`${link.href}/`));
          return (
            <Link
              key={link.href}
              href={link.href}
              // A prefetch here is a session check and role query per link.
              prefetch={false}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-200",
                isActive
                  ? "bg-primary-red/10 border border-primary-red/20 text-primary font-medium"
                  : "text-muted-foreground hover:text-primary hover:bg-surface-hover",
              )}
            >
              <span className="flex-shrink-0 w-4 h-4">{link.icon}</span>
              {link.label}
            </Link>
          );
        })}
          </div>
        ))}
      </nav>

      {/* Help & docs */}
      <div className="px-2 py-2 border-t border-border">
        <a
          href={`${SITE_URL}/learn`}
          target="_blank"
          rel="noopener"
          onClick={onNavigate}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-200 text-muted-foreground hover:text-primary hover:bg-surface-hover"
        >
          <HelpCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">Help &amp; Docs<span className="sr-only"> (opens in a new tab)</span></span>
          <ExternalLink className="w-3 h-3 text-muted-foreground" />
        </a>
      </div>
    </aside>
  );
}
