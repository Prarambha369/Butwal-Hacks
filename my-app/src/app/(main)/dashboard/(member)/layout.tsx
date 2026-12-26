/**
 * Margins for dashboard pages every signed-in role can open. They sit outside
 * the role dashboards, so they get no shell; these match the shell's spacing
 * and the site header's width.
 */
export default function MemberPageLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 md:pb-10 lg:px-8">{children}</div>;
}
