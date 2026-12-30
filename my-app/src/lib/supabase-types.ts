
export type Role = 'hacker' | 'organizer' | 'maintainer' | 'sponsor' | 'lead'

export interface Profile {
  id: string
  full_name: string
  slug_id: string
  email: string | null
  role: Role
  is_claimed: boolean
  github_username: string | null
  bio: string | null
  avatar_url: string | null
  is_suspended: boolean
  has_completed_onboarding: boolean
  /** false hides the profile from every public surface (migration 147) */
  is_listed: boolean
  created_at: string
  bh_id: string
  socials?: {
    github?: string
    linkedin?: string
    twitter?: string
    website?: string
  }
  skills?: string[]
  trust_markers?: TrustMarker[]
  ai_summary?: string | null
}

export interface BHEvent {
  id: string
  organizer_id: string
  title: string
  description: string | null
  start_date: string
  end_date: string
  location: string | null
  banner_url: string | null
  /** Cloudinary public_id of the banner (migration 150). */
  banner_public_id?: string | null
  is_published: boolean
  created_at: string
}

export interface TrustMarker {
  id: string
  profile_id: string
  issuer_id: string
  event_id: string | null
  type: string
  title: string
  description: string | null
  is_revoked: boolean
  revocation_reason: string | null
  crypto_signature: string | null
  created_at: string
}

export type ProjectCategory = 'Web App' | 'Mobile App' | 'AI/ML' | 'Data Science' | 'Blockchain' | 'Hardware/IoT' | 'DevOps/Tools' | 'Game Dev' | 'Open Source Tool' | 'Other';

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Web App',
  'Mobile App',
  'AI/ML',
  'Data Science',
  'Blockchain',
  'Hardware/IoT',
  'DevOps/Tools',
  'Game Dev',
  'Open Source Tool',
  'Other',
];

export interface Project {
  id: string
  team_id: string | null
  event_id: string | null
  title: string
  description: string | null
  demo_url: string | null
  github_url: string | null
  cover_image: string | null
  video_url: string | null
  tech_stack: string[]
  category: ProjectCategory | null
  github_verified: boolean
  github_meta: GitHubMeta | null
  created_at: string
  gallery: string[] | null
  /** Prize categories the team opted into at submission. */
  prize_categories: string[] | null
  /** AI tools the team disclosed using. */
  ai_tools: string[] | null
  /** When the hackathon rules were accepted. */
  rules_accepted_at: string | null
  /** Whether the team attested that the code is publicly available. */
  public_code_attested: boolean
  project_likes?: { count: number }[]
}

export interface Team {
  id: string
  event_id: string
  name: string
  looking_for_members: boolean
  created_at: string
}

export interface TeamMember {
  id: string
  team_id: string
  profile_id: string
  is_captain: boolean
  created_at: string
}

export interface EventRegistration {
  id: string
  event_id: string
  profile_id: string
  attended: boolean
  created_at: string
  /** When the Code of Conduct was accepted at registration. */
  code_of_conduct_accepted_at: string | null
  /** When the Hackathon Rules and the Privacy Policy were accepted. */
  rules_accepted_at: string | null
  privacy_accepted_at: string | null
  /** Which version of the policy text was accepted. */
  policy_version: string | null
  /** Optional communications opt-in. Off unless explicitly checked. */
  marketing_opt_in: boolean
}

export interface AuditLog {
  id: string
  actor_id: string
  action: string
  target_type: string | null
  target_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

export interface Photo {
  id: string
  event_id: string
  uploader_id: string
  url: string
  span: number
  tagged_profiles: string[]
  created_at: string
}

export interface ApiKey {
  id: string
  profile_id: string
  key_hash: string
  name: string
  is_active: boolean
  last_used_at: string | null
  created_at: string
}

export type CertificateDesign = 'hackday-2026'

export interface CertificateRow {
  id: string
  profile_id: string | null
  event_id: string | null
  issue_date: string
  status: string | null
  auth0_user_id?: string | null
  /** Human-readable unique ID, format BH-<EVENTCODE>-<6 chars> (migration 160). */
  certificate_number: string | null
  /** Award title for achievement certificates; null for participation (migration 160). */
  award: string | null
  /** Team name printed on fixed-design certificates (migration 160). */
  team_name: string | null
  /** Fixed PDF renderer key, or null to use the event template (migration 160). */
  design: CertificateDesign | null
  /** Maintainer-only revocation reason (migration 163). Read only on the trust override page. */
  revocation_reason: string | null
  created_at: string
}

// ─── Display Types (UI-facing, not DB schema) ─────────────────

interface GitHubMeta {
  stargazers_count: number
  forks_count: number
  commit_count: number
  readme_preview: string | null
  pushed_at: string | null
  topics: string[]
  language: string | null
}

export interface Certificate {
  id: string
  title: string
  issuer: string
  date: string
  year: string
  verified: 'Verified' | 'NotVerified' | 'UnknownSource'
  certificateUrl?: string
  verificationTrail?: string
}

export interface EventHistory {
  id: string
  name: string
  date: string
  role: 'Participant' | 'Organizer' | 'Mentor' | 'Volunteer' | 'Winner' | 'Runner-up' | 'Speaker' | 'Judge'
  status: 'Completed' | 'Upcoming'
  eventLogo?: string
}

export interface HackerProfile {
  uniqueId: string
  name: string
  avatar: string
  bannerUrl?: string
  role: Role
  bio: string
  socials: {
    github?: string
    linkedin?: string
    twitter?: string
    website?: string
  }
  certificates: Certificate[]
  projects: DisplayProject[]
  events: EventHistory[]
  photos: DisplayPhoto[]
  trustMarkers?: TrustMarker[]
  id?: string
  /** Auth0 user ID (auth0|abc...) — server-side lookups only. Never serialised
   *  to a public page; the public profile deliberately omits it. */
  auth0_user_id?: string
  /** Email address — used for Gravatar fallback on the public profile */
  email?: string
}

interface DisplayProject {
  id: string
  name: string
  description: string
  image: string
  techStack: string[]
  githubUrl?: string
  demoUrl?: string
  hackathonOrigin: string
}

export interface DisplayPhoto {
  id: string
  url: string
  event: string
  date: string
  span: number
}
