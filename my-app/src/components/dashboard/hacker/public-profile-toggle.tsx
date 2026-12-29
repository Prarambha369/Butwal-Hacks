"use client";

import { useState } from "react";
import { ExternalLink, Eye } from "lucide-react";
import { toast } from "sonner";
import { setProfileListed } from "@/lib/actions/profile";
import { cn } from "@/lib/utils";

/** The switch that makes a member's profile public. Off until they turn it on. */
export function PublicProfileToggle({ initialListed, profileUrl }: { initialListed: boolean; profileUrl?: string }) {
  const [listed, setListed] = useState(initialListed);
  const [saving, setSaving] = useState(false);

  const change = async (next: boolean) => {
    setSaving(true);
    try {
      const result = await setProfileListed(next);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setListed(next);
      toast.success(next ? "Your profile is public now." : "Your profile is private now.");
    } catch {
      toast.error("Could not save that. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <span className="relative shrink-0">
          <input
            type="checkbox"
            role="switch"
            checked={listed}
            disabled={saving}
            onChange={(e) => change(e.target.checked)}
            aria-describedby="public-profile-help"
            className="peer sr-only"
          />
          <span
            className={cn(
              "block h-6 w-10 rounded-full transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-red peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background",
              listed ? "bg-primary-red" : "bg-muted-foreground",
              saving && "opacity-60",
            )}
          >
            <span
              className={cn(
                "absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200",
                listed ? "translate-x-5" : "translate-x-1",
              )}
            />
          </span>
        </span>
        <span className="text-sm font-bold text-primary">Make my profile public</span>
      </label>

      <div id="public-profile-help" className="space-y-2 text-xs leading-relaxed text-muted-foreground">
        <p>
          When this is on, anyone on the internet can see your name, photo, bio, skills, links, projects
          and achievements. They can find you in the member directory, search and the mentor list, and on
          your team and project pages.
        </p>
        <p>
          You can turn it off here at any time, and those pages stop showing you. Someone who checks one
          of your certificates still sees your name on it.
        </p>
      </div>

      {listed && profileUrl && (
        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center justify-between rounded-lg border border-primary-red/20 bg-primary-red/10 p-3 transition-all duration-150 ease-out hover:bg-primary-red/15"
        >
          <span className="flex items-center gap-2 text-xs font-semibold">
            <Eye size={14} className="text-primary-red" />
            View my public profile
          </span>
          <ExternalLink size={14} className="text-primary-red/60 transition-colors group-hover:text-primary-red" />
        </a>
      )}
    </div>
  );
}
