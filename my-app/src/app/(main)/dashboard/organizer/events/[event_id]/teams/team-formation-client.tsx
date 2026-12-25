"use client";

import { useState, useCallback, useRef } from "react";
import Image from "next/image";
import { Plus, Trash2, UserPlus, Loader2, Users, Check, X } from "lucide-react";
import { cn, getAvatarUrl } from "@/lib/utils";
import { toast } from "sonner";
import type { EventTeam, TeamFormationMember } from "@/lib/actions/teams";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField, focusFirstInvalidField } from "@/components/ui/form-field";
import { AsyncStatus } from "@/components/ui/async-status";

interface TeamFormationClientProps {
  eventId: string;
  initialTeams: EventTeam[];
  initialUnassigned: TeamFormationMember[];
}

export function TeamFormationClient({
  eventId,
  initialTeams,
  initialUnassigned,
}: TeamFormationClientProps) {
  const [teams, setTeams] = useState<EventTeam[]>(initialTeams);
  const [unassigned, setUnassigned] = useState<TeamFormationMember[]>(initialUnassigned);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<EventTeam | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  /** Field error on the team-name input; cleared once the name is valid again. */
  const [nameError, setNameError] = useState<string | null>(null);
  /** The create attempt itself failed (action rejected). */
  const [createError, setCreateError] = useState<string | null>(null);
  const createFormRef = useRef<HTMLDivElement>(null);

  const refreshData = useCallback(async () => {
    const [updatedTeams, updatedUnassigned] = await Promise.all([
      (await import("@/lib/actions/teams")).getEventTeams(eventId),
      (await import("@/lib/actions/teams")).getUnassignedAttendees(eventId),
    ]);
    setTeams(updatedTeams);
    setUnassigned(updatedUnassigned);
  }, [eventId]);

  const resetForm = useCallback(() => {
    setShowCreateForm(false);
    setNewTeamName("");
    setSelectedMembers(new Set());
    setNameError(null);
    setCreateError(null);
  }, []);

  const handleCreate = useCallback(async () => {
    const name = newTeamName.trim();
    if (!name) {
      setNameError("Team name is required.");
      // Double rAF: React writes aria-invalid in the commit that follows this
      // handler, and a single rAF callback can fire before that commit has
      // landed in the DOM. The inner callback runs one full frame after the
      // outer one, past both the commit and the paint, so
      // focusFirstInvalidField reliably sees the [aria-invalid="true"] target.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => focusFirstInvalidField(createFormRef.current));
      });
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const { forceCreateTeam } = await import("@/lib/actions/teams");
      const result = await forceCreateTeam(eventId, name, [...selectedMembers]);

      if (!result.success) {
        setCreateError(result.error ?? "Could not create the team. Try again.");
        return;
      }

      toast.success("Team created!");
      await refreshData();
      resetForm();
    } catch {
      setCreateError("Could not create the team. Try again.");
    } finally {
      setCreating(false);
    }
  }, [newTeamName, selectedMembers, eventId, resetForm, refreshData]);

  const handleAddMember = useCallback(async (teamId: string, profileId: string) => {
    setAddingTo(teamId);
    try {
      const { forceAddTeamMember } = await import("@/lib/actions/teams");
      const result = await forceAddTeamMember(teamId, profileId);

      if (!result.success) {
        toast.error(result.error ?? "Failed to add member.");
        return;
      }

      toast.success("Member added.");
      setSelectedTeamId("");
      await refreshData();
    } catch {
      toast.error("Failed to add member.");
    } finally {
      setAddingTo(null);
    }
  }, [eventId, refreshData]);

  const handleRemoveMember = useCallback(async (teamId: string, profileId: string) => {
    try {
      const { removeTeamMember } = await import("@/lib/actions/teams");
      const result = await removeTeamMember(teamId, profileId);

      if (!result.success) {
        toast.error(result.error ?? "Failed to remove member.");
        return;
      }

      toast.success("Member removed.");
      await refreshData();
    } catch {
      toast.error("Failed to remove member.");
    }
  }, [eventId, refreshData]);

  const handleDeleteTeam = useCallback(async (teamId: string) => {
    try {
      const { deleteTeam } = await import("@/lib/actions/teams");
      const result = await deleteTeam(teamId);

      if (!result.success) {
        toast.error(result.error ?? "Failed to delete team.");
        return;
      }

      toast.success("Team deleted.");
      await refreshData();
    } catch {
      toast.error("Failed to delete team.");
    }
  }, [eventId, refreshData]);

  const toggleMember = useCallback((profileId: string) => {
    setSelectedMembers((prev) => {
      const next = new Set(prev);
      if (next.has(profileId)) {
        next.delete(profileId);
      } else {
        next.add(profileId);
      }
      return next;
    });
  }, []);

  const inputClass = "w-full bg-background/50 border border-border/30 rounded-lg px-4 py-3 outline-none transition-all duration-200 placeholder:text-muted/50 focus:border-bh-red-500/50 focus:ring-2 focus:ring-bh-red-500/20 hover:border-border/60 text-sm";

  return (
    <div className="space-y-8">
      {/* Create Team Section */}
      <div className="bh-card border border-border p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-primary flex items-center gap-2">
            <Plus className="w-4 h-4 text-primary-red" />
            Create New Team
          </h2>
          {!showCreateForm && (
            <button
              onClick={() => setShowCreateForm(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-bh-red-action text-white text-[10px] font-bold hover:bg-deep-red transition-all"
            >
              <Plus className="w-3 h-3" />
              New Team
            </button>
          )}
        </div>

        {showCreateForm && (
          <div ref={createFormRef} className="space-y-4 pt-2 border-t border-border">
            <FormField
              label="Team Name"
              required
              error={nameError}
              labelClassName="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground"
            >
              {({ id, "aria-describedby": describedBy, "aria-invalid": invalid, "aria-required": required }) => (
                <input
                  id={id}
                  type="text"
                  value={newTeamName}
                  onChange={(e) => {
                    setNewTeamName(e.target.value);
                    // The error persists until the field is valid again.
                    setNameError((prev) => (prev && e.target.value.trim() ? null : prev));
                  }}
                  placeholder="e.g. Team Alpha"
                  className={inputClass}
                  autoFocus
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  aria-required={required}
                />
              )}
            </FormField>

            {/* Member selector */}
            <div className="space-y-2">
              <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground">
                Assign Members ({selectedMembers.size} selected)
              </label>
              {unassigned.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No unassigned attendees available. All registered attendees are already on a team.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto">
                  {unassigned.map((attendee) => (
                    <button
                      key={attendee.profile_id}
                      onClick={() => toggleMember(attendee.profile_id)}
                      className={cn(
                        "flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all",
                        selectedMembers.has(attendee.profile_id)
                          ? "border-primary-red/50 bg-primary-red/5"
                          : "border-border hover:border-muted-foreground/30 bg-surface",
                      )}
                    >
                      <div className="relative w-8 h-8 rounded-full overflow-hidden shrink-0 ring-1 ring-border">
                        <Image
                          src={getAvatarUrl(attendee.avatar_url, attendee.full_name)}
                          alt={attendee.full_name}
                          width={32}
                          height={32}
                          className="object-cover w-full h-full"
                          unoptimized
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-primary truncate">
                          {attendee.full_name}
                        </p>
                        <p className="text-[10px] font-mono text-muted-foreground">
                          {attendee.bh_id}
                        </p>
                      </div>
                      {selectedMembers.has(attendee.profile_id) && (
                        <Check className="w-4 h-4 text-primary-red shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={resetForm}
                className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:text-primary transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={creating}
                aria-busy={creating}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-bh-red-action text-white text-xs font-bold hover:bg-deep-red transition-all disabled:opacity-50"
              >
                {creating ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Plus className="w-3 h-3" />
                )}
                Create Team
              </button>
            </div>
            <AsyncStatus
              state={createError ? "error" : "idle"}
              error={createError}
              errorClassName="text-xs font-semibold text-status-red"
            />
          </div>
        )}
      </div>

      {/* Teams List */}
      {teams.length === 0 && !showCreateForm ? (
        <EmptyState
          icon={<Users className="w-12 h-12" />}
          mascot="thinking-puzzled"
          title="No teams yet"
          description="Create teams and assign attendees to organize participants for this event."
          actions={[
            { label: "Open team matching", href: "/dashboard/hacker/team-matching", variant: "primary" },
          ]}
        />
      ) : (
        <div className="grid gap-4">
          {teams.map((team) => (
            <div
              key={team.id}
              className="bh-card border border-border p-5 transition-all duration-200 hover:shadow-md"
            >
              {/* Team header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-primary">{team.name}</h3>
                  <p className="text-[10px] font-mono text-muted-foreground">
                    {team.member_count} member{team.member_count !== 1 ? "s" : ""}
                  </p>
                </div>
                <button
                  onClick={() => setDeleting(team)}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-primary-red transition-colors"
                  title="Delete team"
                  aria-label={`Delete ${team.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Members list */}
              <div className="space-y-2">
                {team.members.map((member) => (
                  <div
                    key={member.profile_id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-surface border border-border/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative w-8 h-8 rounded-full overflow-hidden shrink-0 ring-1 ring-border">
                        <Image
                          src={getAvatarUrl(member.avatar_url, member.full_name)}
                          alt={member.full_name}
                          width={32}
                          height={32}
                          className="object-cover w-full h-full"
                          unoptimized
                        />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-primary">{member.full_name}</p>
                        <p className="text-[9px] font-mono text-muted-foreground">{member.bh_id}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRemoveMember(team.id, member.profile_id)}
                      className="p-1.5 rounded-md text-muted-foreground hover:text-primary-red transition-colors"
                      title="Remove member"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add member button */}
              {unassigned.length > 0 && (
                <div className="mt-3 pt-3 border-t border-border">
                  {addingTo === team.id ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Adding member...
                    </div>
                  ) : (
                    <div className="relative group">
                      <select
                        value={selectedTeamId === team.id ? selectedTeamId : ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val) {
                            handleAddMember(team.id, val);
                          }
                        }}
                        className="w-full py-2 px-3 rounded-lg border border-border/50 bg-surface text-xs text-muted-foreground cursor-pointer focus:outline-none focus:border-primary-red/30 appearance-none"
                      >
                        <option value="" disabled>
                          Add member from attendees...
                        </option>
                        {unassigned.map((a) => (
                          <option key={a.profile_id} value={a.profile_id}>
                            {a.full_name} ({a.bh_id})
                          </option>
                        ))}
                      </select>
                      <UserPlus className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this team?"
          entityName={deleting.name}
          consequence="The team is deleted for good and its members go back to the list of people without a team."
          confirmLabel="Delete team"
          irreversible
          onConfirm={() => handleDeleteTeam(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
