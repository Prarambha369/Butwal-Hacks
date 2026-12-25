"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { Trophy, Link as LinkIcon, LogOut, Trash2, ShieldCheck, UserPlus, Users } from 'lucide-react';
import TeamRequestList from '@/components/dashboard/team-request-list';
import TeamInviteList from '@/components/dashboard/team-invite-list';
import InviteHackerModal from '@/components/dashboard/invite-hacker-modal';
import LinkProjectModal from '@/components/dashboard/link-project-modal';

import { getMyTeams, type MyTeam } from '@/lib/actions/my-reads';
import { getAvatarUrl } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

export default function TeamManagement() {
  const [teams, setTeams] = useState<MyTeam[]>([]);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const mine = await getMyTeams();
      setProfileId(mine.profileId);
      setTeams(mine.teams);
    } catch {
      setError('Could not load your teams. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const team = teams.find((t) => t.id === teamId) ?? teams[0];
  const isCaptain = Boolean(team?.members.some((m) => m.id === profileId && m.is_captain));

  /** Runs a team action. The server decides whether the caller may do it. */
  const run = async (action: () => Promise<{ success: boolean; error?: string }>, done: string) => {
    setError(null);
    try {
      const result = await action();
      if (!result.success) {
        setError(result.error ?? 'That did not work. Try again.');
        return;
      }
      toast.success(done);
      await refresh();
    } catch {
      setError('That did not work. Check your connection and try again.');
    }
  };

  const removeMember = (memberId: string, done: string) =>
    run(async () => (await import('@/lib/actions/teams')).removeTeamMember(team.id, memberId), done);
  const deleteTeam = () =>
    run(async () => (await import('@/lib/actions/teams')).deleteTeam(team.id), 'Team deleted');

  if (loading) return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-1 space-y-6">
        <div className="bh-card p-8 space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-5 w-5 rounded" />
          </div>
          <div className="space-y-4">
            <div className="space-y-1">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-40" />
            </div>
            <div className="space-y-1">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-5 w-28" />
            </div>
          </div>
          <div className="pt-6 border-t border-border space-y-4">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-12" />
            </div>
          </div>
        </div>
        <div className="bh-card p-8 space-y-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </div>
      <div className="lg:col-span-2 space-y-6">
        <div className="bh-card p-8 space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-8 w-32 rounded-lg" />
          </div>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 p-4 rounded-lg border border-border">
              <Skeleton className="h-10 w-10 rounded-full shrink-0" />
              <div className="space-y-1.5 flex-1">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-primary-red/10 border border-primary-red/30 text-primary-red text-sm">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-primary-red hover:text-deep-red text-xs">Dismiss</button>
        </div>
      )}
      <TeamInviteList onUpdate={refresh} />
      {!team ? !error && (
        <EmptyState
          icon={<Users className="w-12 h-12" />}
          mascot="thinking-puzzled"
          title="You are not on a team yet"
          description="Create a team for an event you registered for, or ask a friend to invite you."
          actions={[
            { label: 'Create a team', href: '/teams/create', variant: 'primary' },
            { label: 'Find teammates', href: '/dashboard/hacker/team-matching', variant: 'secondary' },
          ]}
        />
      ) : (
      <>
      {teams.length > 1 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-primary sm:max-w-md">
          Choose a team
          <select
            value={team.id}
            onChange={(e) => setTeamId(e.target.value)}
            className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-primary"
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>{t.event ? `${t.name} (${t.event})` : t.name}</option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Team Info Card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bh-card p-8 space-y-6">
            <h2 className="text-xl font-bold">Team Details</h2>
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-mono text-muted-foreground uppercase tracking-widest">Team Name</p>
              <p className="text-2xl font-bold">{team.name}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-mono text-muted-foreground uppercase tracking-widest">Event</p>
              <p className="text-sm text-primary">{team.event ?? 'No event'}</p>
              </div>
            </div>
            <div className="pt-6 border-t border-border space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Members</span>
                <span className="font-medium">{team.members.length}</span>
              </div>
              <Button variant="ghost" className="w-full" onClick={() => setLeaving(true)}>
                {isCaptain ? <Trash2 /> : <LogOut />} {isCaptain ? 'Delete team' : 'Leave team'}
              </Button>
            </div>
          </div>

          <div className="bh-card p-8 space-y-6">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <LinkIcon className="w-5 h-5 text-primary-red" /> Project Linkage
            </h2>
            <p className="text-sm text-muted-foreground">
              Connect your team to a project submission to make it official.
            </p>
            <button
              onClick={() => setIsLinkModalOpen(true)}
              className="w-full py-3 rounded-lg bg-surface-hover border border-border hover:bg-surface-hover transition-all text-sm font-bold flex items-center justify-center gap-2"
            >
              <Trophy className="w-4 h-4" /> Link Project
            </button>
          </div>

          {isLinkModalOpen && (
            <LinkProjectModal
              teamId={team.id}
              onClose={() => setIsLinkModalOpen(false)}
              onSuccess={refresh}
            />
          )}
        </div>

        {/* Members List */}
        <div className="lg:col-span-2 space-y-6">
          <TeamRequestList teamId={team.id} onUpdate={refresh} />
          <div className="bh-card p-8 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Squad Members</h2>
              <button
                onClick={() => setIsInviteModalOpen(true)}
                className="p-2 rounded-lg bg-surface-hover border border-border hover:bg-surface-hover transition-all text-xs font-bold flex items-center gap-2"
              >
                <UserPlus className="w-4 h-4" /> Invite Hacker
              </button>
            </div>

            {isInviteModalOpen && (
              <InviteHackerModal
                teamId={team.id}
                onClose={() => setIsInviteModalOpen(false)}
                onSuccess={refresh}
              />
            )}

            <div className="space-y-4">
              {team.members.map((member) => (
                <div key={member.id} className="flex items-center justify-between p-4 rounded-lg bg-surface-hover border border-border hover:bg-background/[0.07] transition-all">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="relative w-10 h-10 shrink-0 rounded-full overflow-hidden ring-2 ring-white/10">
                      <Image
                        src={getAvatarUrl(member.avatar_url, member.full_name)}
                        alt=""
                        fill
                        className="object-cover"
                        unoptimized={!member.avatar_url}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm break-words">{member.full_name}</p>
                      <p className="text-xs font-mono text-muted-foreground">{member.bh_id}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {member.is_captain && (
                      <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-primary-red/10 text-primary-red text-[10px] font-bold uppercase">
                        <ShieldCheck className="w-3 h-3" /> Captain
                      </div>
                    )}
                    {isCaptain && member.id !== profileId && (
                      <button
                        onClick={() => removeMember(member.id, 'Member removed from team')}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-primary-red transition-colors"
                        aria-label={`Remove ${member.full_name} from the team`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {leaving && (
        <ConfirmDialog
          title={isCaptain ? 'Delete this team?' : 'Leave this team?'}
          entityName={team.name}
          consequence={
            isCaptain
              ? 'The team is deleted for everyone on it. This cannot be undone.'
              : 'You will need a new invite to come back.'
          }
          confirmLabel={isCaptain ? 'Delete team' : 'Leave team'}
          irreversible={isCaptain}
          onConfirm={() => (isCaptain ? deleteTeam() : removeMember(profileId!, 'You left the team'))}
          onClose={() => setLeaving(false)}
        />
      )}
      </>
      )}
    </div>
  );
}
