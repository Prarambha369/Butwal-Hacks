import { SITE_URL } from '@/lib/constants'
import { createServiceClient } from '@/utils/supabase';
import { redirect } from 'next/navigation';
import { auth0 } from "@/lib/auth0";
import { User } from 'lucide-react';
import { ProfileBannerField } from '@/components/dashboard/hacker/profile-banner-field';
import ProfileSettingsForm from '@/components/dashboard/hacker/profile-form';
import ProfileOnboardingGuide from '@/components/dashboard/hacker/profile-onboarding-guide';
import { PublicProfileToggle } from '@/components/dashboard/hacker/public-profile-toggle';
import LinkedAccounts from '@/components/dashboard/hacker/linked-accounts';
import GoogleCalendarSettings from '@/components/dashboard/google-calendar-settings';
import { readLinkedAccounts } from '@/lib/auth0-providers';
import { isGoogleCalendarConfigured } from '@/lib/google-calendar/config';
import { buildPageMetadata } from "@/lib/seo"


export const metadata = { ...buildPageMetadata({title: "My Profile", description: "View and edit your profile", path: "/dashboard/hacker/profile", keywords: []}) };

export default async function HackerProfileSettingsPage() {
  const session = await auth0.getSession();
  const userId = session?.user?.sub;

  if (!userId) redirect('/sign-in');

  const supabase = createServiceClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('auth0_user_id', userId)
    .single();

  const fullName = profile?.full_name as string | undefined;
  const bio = profile?.bio as string | undefined;
  const avatarUrl = profile?.avatar_url as string | undefined;
  const socials = profile?.socials as Record<string, string> | undefined;
  const bhId = profile?.bh_id as string | undefined;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-primary">Profile Settings</h1>
          <p className="text-sm text-muted-foreground">Edit your profile and choose whether it is public. Social links and avatar are saved here; they are not synced automatically on login.</p>
        </div>
      </div>

      {/* Profile onboarding guide — shown until all profile fields are complete */}
      <ProfileOnboardingGuide
        fullName={fullName}
        bio={bio}
        avatarUrl={avatarUrl}
        socials={socials}
        connectedProviders={[
          userId.split('|')[0], // the account they sign in with
          ...readLinkedAccounts(profile?.linked_accounts).map((account) => account.provider),
        ]}
        bhId={bhId}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bh-card p-4 sm:p-6 md:p-8 space-y-6">
            <ProfileSettingsForm initialProfile={profile || {}} />
          </div>
          <div className="bh-card p-4 sm:p-6 md:p-8">
            <ProfileBannerField initialUrl={(profile?.banner_url as string | null) ?? null} />
          </div>
        </div>

        <div className="space-y-6">
          <LinkedAccounts />
          {isGoogleCalendarConfigured() && <GoogleCalendarSettings />}

          <div id="visibility" className="bh-card p-6 space-y-4 scroll-mt-24">
            <h3 className="font-bold flex items-center gap-2">
              <User size={18} className="text-primary-red" />
              Who can see your profile
            </h3>
            <PublicProfileToggle
              initialListed={profile?.is_listed === true}
              profileUrl={`${SITE_URL}/p/${profile?.slug_id || profile?.bh_id}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
