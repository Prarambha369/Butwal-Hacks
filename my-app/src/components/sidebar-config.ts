import type { DashboardChoices } from "@/lib/dashboard-choices"
import type { Role } from "@/lib/supabase-types";

export interface NavLink {
  href: string
  label: string
  icon: React.ReactNode
  /** Optional grouping label rendered by the sidebars (SidebarNav). */
  section?: string
}

export type SlimProfile = {
  full_name?: string | null;
  bio?: string | null;
  socials?: Record<string, string> | null;
  trust_markers?: unknown[] | null;
}

export interface DashboardSidebarProps {
  choices: DashboardChoices
  role: Role
  slugId: string
  links: NavLink[]
  onboardingProfile?: SlimProfile | null
  onboardingProjectCount?: number
}

export interface RoleStyle {
  dot: string
  badgeText: string
  activeClass: string
}

export const roleConfig: Record<Role, RoleStyle> = {
  hacker: {
    dot: "bg-status-green",
    badgeText: "hacker",
    activeClass: "bg-surface-hover text-primary font-semibold",
  },
  sponsor: {
    dot: "bg-status-blue",
    badgeText: "sponsor",
    activeClass: "bg-status-blue/8 text-primary font-semibold",
  },
  organizer: {
    dot: "bg-status-yellow",
    badgeText: "organizer",
    activeClass: "bg-surface-hover text-primary font-semibold",
  },
  maintainer: {
    dot: "bg-primary-red",
    badgeText: "maintainer",
    activeClass: "bg-primary-red/8 text-primary-red font-semibold border border-primary-red/20",
  },
  lead: {
    dot: "bg-status-teal",
    badgeText: "lead",
    activeClass: "bg-status-teal/8 text-status-teal font-semibold border border-status-teal/20",
  },
}
