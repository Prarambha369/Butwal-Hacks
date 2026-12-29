"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { CloudinaryUpload } from "@/components/cloudinary-upload";
import { PersonAvatar } from "@/components/ui/person-avatar";
import { useAuthUser } from "@/components/auth-user-provider";
import { generateProfileSummary, removeProfileSummary } from "@/lib/actions/generate-profile-summary";
import { addEventPhotos } from "@/lib/actions/photos";
import { isOwnProfile } from "@/lib/actions/profile";
import { appUrl } from "@/lib/app-origin";
import { SITE_URL } from "@/lib/constants";
import { cloudinaryUrl } from "@/lib/utils";
import type { PublicProfile } from "@/lib/profile-public";

// The server renders what every visitor sees. Owner-only controls are added in
// the browser after a session check, so the page itself stays cached.

const count = (n: number, word: string) => (n ? `${n} ${word}${n === 1 ? "" : "s"}` : null);

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kathmandu" });

const linkClass = "inline-flex min-h-11 items-center font-semibold text-bh-red-text underline";

export default function ProfileClient({ profile }: { profile: PublicProfile }) {
  const { user } = useAuthUser();
  const [ownerOf, setOwnerOf] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    isOwnProfile(profile.id)
      .then((own) => !cancelled && setOwnerOf(own ? profile.id : null))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, profile.id]);

  const isOwner = Boolean(user) && ownerOf === profile.id;
  const otherProjects = profile.projects.filter((p) => !profile.events.some((e) => e.id === p.eventId));
  const prizes = profile.certificates.filter((c) => c.award).length;
  const counts = [
    count(profile.events.length, "event"),
    count(profile.projects.length, "project"),
    count(profile.certificates.length, "certificate"),
    count(prizes, "prize"),
  ].filter(Boolean);

  /** A section with nothing in it is left out, except for its owner, who gets a hint. */
  const section = (title: string, empty: boolean, hint: string, children: ReactNode) =>
    empty && !isOwner ? null : (
      <Section title={title}>{empty ? <p className="text-sm text-text-muted">{hint}</p> : children}</Section>
    );

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="flex justify-center py-5">
        <a href={user ? appUrl("/dashboard") : SITE_URL} className="flex min-h-11 flex-col items-center text-center">
          <Image src="/favicon.svg" alt="" width={40} height={40} unoptimized />
          <span className="mt-2 font-bold text-text-primary">Butwal Hacks</span>
          <span className="text-xs text-text-muted">Established in 2025</span>
        </a>
      </header>

      <div className="bh-card overflow-hidden !p-0">
        {profile.bannerUrl ? (
          <div className="relative aspect-[3/1]">
            <Image src={cloudinaryUrl(profile.bannerUrl, 1600)} alt="" fill unoptimized priority className="object-cover" />
          </div>
        ) : (
          <div className="h-24 border-b-4 border-bh-red-500 bg-surface-hover sm:h-32" />
        )}
        <div className="px-4 pb-5 sm:px-6">
          <div className="relative -mt-12 h-24 w-24 overflow-hidden rounded-full border-4 border-background bg-background">
            <PersonAvatar src={profile.avatarUrl} name={profile.name} size={96} initialsClassName="text-2xl" />
          </div>
          <h1 className="mt-3 break-words text-2xl font-black text-text-primary sm:text-3xl">{profile.name}</h1>
          <p className="text-sm text-text-muted">
            <span className="font-mono">{profile.bhId}</span>
            {profile.role !== "hacker" && <span className="capitalize">, {profile.role}</span>}
          </p>
          {profile.bio && <p className="mt-3 break-words text-text-body">{profile.bio}</p>}
          {counts.length > 0 && <p className="mt-3 text-sm font-semibold text-text-primary">{counts.join(" · ")}</p>}
          <div className="mt-1 flex flex-wrap gap-x-5 text-sm">
            {profile.socials.map((s) => (
              <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className={linkClass}>
                {s.label}
              </a>
            ))}
            <button type="button" onClick={() => copy(window.location.href, "Profile link copied.")} className={linkClass}>
              Copy profile link
            </button>
            {isOwner && (
              <a href={appUrl("/dashboard/hacker/profile")} className={linkClass}>
                Edit profile and banner
              </a>
            )}
          </div>
        </div>
      </div>

      {(profile.aiSummary || isOwner) && <Summary profile={profile} isOwner={isOwner} />}

      {section(
        "Certificates",
        profile.certificates.length === 0,
        "Certificates from events you attend show up here.",
        <ul className="bh-card divide-y divide-border !px-4 !py-0">
          {profile.certificates.map((c, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-text-primary">{c.event}</p>
                {c.award && <p className="text-sm text-text-body">{c.award}</p>}
              </div>
              {!c.claimed ? (
                <span className="text-sm text-text-muted">Not claimed yet</span>
              ) : c.href ? (
                <Link prefetch={false} href={c.href} className={`${linkClass} text-sm`}>
                  View certificate
                </Link>
              ) : null}
            </li>
          ))}
        </ul>,
      )}

      {section(
        "Events",
        profile.events.length === 0,
        "Events you take part in show up here.",
        <ul className="bh-card divide-y divide-border !px-4 !py-0">
          {profile.events.map((e) => (
            <li key={e.id} className="py-3">
              {e.slug ? (
                <Link prefetch={false} href={`/events/${e.slug}`} className={linkClass}>
                  {e.title}
                </Link>
              ) : (
                <p className="font-semibold text-text-primary">{e.title}</p>
              )}
              <p className="text-sm text-text-muted">
                {[
                  e.date && formatDate(e.date),
                  e.checkedIn ? "Registered and checked in" : e.registered ? "Registered" : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {e.prizes.length > 0 && <p className="text-sm font-semibold text-text-primary">{e.prizes.join(", ")}</p>}
              {e.teams.map((t) => (
                <p key={t.id} className="text-sm text-text-body">
                  Team{" "}
                  <Link prefetch={false} href={`/teams/${t.id}`} className={linkClass}>
                    {t.name}
                  </Link>
                </p>
              ))}
              {profile.projects
                .filter((p) => p.eventId === e.id)
                .map((p) => (
                  <Project key={p.id} project={p} />
                ))}
            </li>
          ))}
        </ul>,
      )}

      {/* Projects already listed under their event are not repeated here. */}
      {(otherProjects.length > 0 || (isOwner && profile.projects.length === 0)) && (
        <Section title={otherProjects.length < profile.projects.length ? "Other projects" : "Projects"}>
          {otherProjects.length === 0 ? (
            <p className="text-sm text-text-muted">Projects you or your team submit show up here.</p>
          ) : (
            <ul className="bh-card divide-y divide-border !px-4 !py-0">
              {otherProjects.map((p) => (
                <li key={p.id} className="py-3">
                  <Project project={p} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {profile.markers.length > 0 && (
        <Section title="Trust markers">
          <ul className="bh-card divide-y divide-border !px-4 !py-0">
            {profile.markers.map((m) => (
              <li key={m.id} className="py-3">
                <p className={m.isRevoked ? "text-text-muted line-through" : "font-semibold text-text-primary"}>{m.title}</p>
                {m.isRevoked ? (
                  <p className="text-sm text-text-muted">Revoked{m.revocationReason ? `: ${m.revocationReason}` : ""}</p>
                ) : (
                  <>
                    {m.description && <p className="text-sm text-text-body">{m.description}</p>}
                    <button
                      type="button"
                      onClick={() => copy(`${window.location.origin}/api/badges/assertions/${m.id}`, "Badge link copied.")}
                      className={`${linkClass} text-sm`}
                    >
                      Copy badge link
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(profile.photos.length > 0 || isOwner) && (
        <Section title="Photos">
          {profile.photos.length > 0 && (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {profile.photos.map((photo) => (
                <li key={photo.id} className="relative aspect-square overflow-hidden rounded-lg border border-border">
                  <Link prefetch={false} href={`/gallery/${photo.id}`}>
                    <Image src={photo.src} alt={`Photo from ${photo.event}`} fill unoptimized className="object-cover" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {isOwner && <PhotoUpload events={profile.events} />}
        </Section>
      )}

      {isOwner && <EmbedCode bhId={profile.bhId} />}
    </div>
  );
}

function Project({ project }: { project: PublicProfile["projects"][number] }) {
  return (
    <div className="flex gap-4">
      {project.cover && (
        <div className="relative mt-2 h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border">
          <Image src={cloudinaryUrl(project.cover, 200)} alt="" fill unoptimized className="object-cover" />
        </div>
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap gap-x-4">
          <Link prefetch={false} href={`/projects/${project.id}`} className={linkClass}>
            {project.title}
          </Link>
          {project.github && (
            <a href={project.github} target="_blank" rel="noopener noreferrer nofollow" className={`${linkClass} text-sm`}>
              GitHub
            </a>
          )}
        </div>
        {project.description && <p className="line-clamp-2 text-sm text-text-body">{project.description}</p>}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-text-primary">{title}</h2>
      {children}
    </section>
  );
}

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Could not copy. Please copy it by hand.");
  }
}

function Summary({ profile, isOwner }: { profile: PublicProfile; isOwner: boolean }) {
  const [pending, start] = useTransition();
  const run = (action: () => Promise<unknown>, failed: string) =>
    start(async () => {
      try {
        await action();
      } catch {
        toast.error(failed);
      }
    });

  return (
    <Section title="AI summary">
      <p className={profile.aiSummary ? "text-text-body" : "text-sm text-text-muted"}>
        {profile.aiSummary ?? "A short summary written by AI from your profile. Visitors see it only if you create one."}
      </p>
      {isOwner && (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => generateProfileSummary(profile.id), "Could not write a summary. Please try again.")}
            className="bh-btn-secondary disabled:opacity-50"
          >
            {pending ? "Working…" : profile.aiSummary ? "Replace summary" : "Create summary"}
          </button>
          {profile.aiSummary && (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => removeProfileSummary(profile.id), "Could not remove it. Please try again.")}
              className="bh-btn-secondary disabled:opacity-50"
            >
              Remove summary
            </button>
          )}
        </div>
      )}
    </Section>
  );
}

function PhotoUpload({ events }: { events: PublicProfile["events"] }) {
  const [eventId, setEventId] = useState("");

  if (events.length === 0) {
    return <p className="text-sm text-text-muted">You can add photos here after you take part in an event.</p>;
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm font-semibold text-text-primary">
        Add photos from an event
        <select
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-3 font-normal"
        >
          <option value="">Choose an event</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
      </label>
      {eventId && (
        <CloudinaryUpload
          entityType="gallery_photo"
          label="Upload a photo"
          onUploadResult={async ({ url, publicId }) => {
            const result = await addEventPhotos(eventId, [{ url, publicId }]).catch(() => null);
            if (result?.success) toast.success("Sent for approval. It shows here once approved.");
            else toast.error(result?.error ?? "Failed to save the photo.");
          }}
          onError={(message) => toast.error(message)}
        />
      )}
    </div>
  );
}

const EMBEDS = {
  card: { label: "Card", width: 360, height: 300, radius: 16 },
  compact: { label: "Compact bar", width: 320, height: 64, radius: 12 },
  badge: { label: "Badge", width: 140, height: 28, radius: 6 },
} as const;

function EmbedCode({ bhId }: { bhId: string }) {
  const [variant, setVariant] = useState<keyof typeof EMBEDS>("card");
  const { width, height, radius } = EMBEDS[variant];
  // Only rendered after the owner check, so window always exists here.
  const code = `<iframe src="${window.location.origin}/widget/${bhId}${variant === "card" ? "" : `?variant=${variant}`}" width="${width}" height="${height}" style="border:none;border-radius:${radius}px;overflow:hidden" title="Verify BH-ID"></iframe>`;

  return (
    <Section title="Verify anywhere">
      <p className="text-sm text-text-muted">Put your live profile badge on another website. Only you see this.</p>
      <label className="block text-sm font-semibold text-text-primary">
        Style
        <select
          value={variant}
          onChange={(e) => setVariant(e.target.value as keyof typeof EMBEDS)}
          className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-3 font-normal"
        >
          {Object.entries(EMBEDS).map(([key, v]) => (
            <option key={key} value={key}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <pre className="select-all whitespace-pre-wrap break-all rounded-lg border border-border p-3 text-xs text-text-body">{code}</pre>
      <button type="button" onClick={() => copy(code, "Embed code copied.")} className="bh-btn-secondary">
        Copy embed code
      </button>
    </Section>
  );
}
