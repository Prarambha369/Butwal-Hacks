"use client";

import React, { useState, useEffect } from 'react';
import { Check, X, Mail } from 'lucide-react';
import { getMyPendingInvites } from '@/lib/actions/my-reads';

import { RoseSpinner } from '@/components/ui/rose-loader';
import { toast } from 'sonner';

interface TeamInviteListProps {
  onUpdate: () => void;
}

interface TeamInviteData {
  id: string;
  team_id: string;
  profile_id: string;
  status: string;
  created_at: string;
  teams: { name: string } | null;
}

export default function TeamInviteList({ onUpdate }: TeamInviteListProps) {
  const [invites, setInvites] = useState<TeamInviteData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetchInvites = async () => {
    setLoading(true);
    try {
      setInvites((await getMyPendingInvites()) as unknown as TeamInviteData[]);
    } catch {
      setError('Could not load team invitations. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvites();
  }, []);

  const handleRespond = async (inviteId: string, accept: boolean) => {
    setError(null);
    try {
      const { acceptTeamInvite } = await import('@/lib/actions/teams');
      if (accept) {
        const result = await acceptTeamInvite(inviteId);
        if (!result.success) {
          setError(result.error ?? 'Could not join the team. Try again.');
          return;
        }
        toast.success('Welcome to the team!');
      } else {
        const { denyTeamInvite } = await import('@/lib/actions/teams');
        if (denyTeamInvite) {
          await denyTeamInvite(inviteId);
          toast.info('Invitation declined');
        } else {
          setError('Unable to decline invitation at this time');
        }
      }
      await fetchInvites();
      onUpdate();
    } catch {
      // The server's own message never reaches the browser in production.
      setError('Could not answer this invitation. Reload the page and try again.');
    }
  };

  if (loading) return <div className="flex justify-center p-4"><RoseSpinner size="sm" /></div>;
  if (invites.length === 0 && !error) {
    return (
      <div className="p-6 rounded-xl bg-surface-hover border border-border mb-8">
        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <Mail className="w-4 h-4" /> Pending Invitations
        </h3>
        <p className="mt-3 text-xs text-muted-foreground font-mono text-center">
          No pending invitations.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-6 rounded-xl bg-surface-hover border border-border mb-8">
      <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
        <Mail className="w-4 h-4" /> Pending Invitations
      </h3>
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-primary-red/10 border border-primary-red/30 text-primary-red text-sm">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-primary-red hover:text-deep-red text-xs">Dismiss</button>
        </div>
      )}
      <div className="space-y-3">
        {invites.map(invite => (
          <div key={invite.id} className="flex items-center justify-between p-3 rounded-lg bg-background border border-border">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-primary-red/20 flex items-center justify-center text-primary-red">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold">{invite.teams?.name || 'Unnamed Team'}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => handleRespond(invite.id, false)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-surface-hover text-muted-foreground hover:text-primary-red transition-colors"
                aria-label={`Decline the invitation from ${invite.teams?.name || 'this team'}`}
              >
                <X className="w-4 h-4" />
              </button>
              <button 
                onClick={() => handleRespond(invite.id, true)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-bh-red-action text-white hover:bg-deep-red transition-colors"
                aria-label={`Accept the invitation from ${invite.teams?.name || 'this team'}`}
              >
                <Check className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Necessary to import Users since I used it in the JSX
import { Users } from 'lucide-react';
