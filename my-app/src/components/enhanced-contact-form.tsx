"use client";

import type { FormEvent } from "react"
import { useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { SPONSOR_EMAIL } from "@/lib/constants"

const TOPICS = [
  { value: "general", label: "General question", hint: "What do you want to ask or tell us? Anything is fine." },
  { value: "volunteer", label: "Volunteering", hint: "Tell us your skills and how much time you can give." },
  { value: "sponsor", label: "Sponsorship", hint: "Tell us about your organization and what you want to support." },
  { value: "press", label: "Press", hint: "Outlet, deadline, and what you need from us." },
  { value: "chapter", label: "Starting a chapter", hint: "Your school or campus, city, and who is with you." },
] as const;

/**
 * Where the form posts: the `contact` Supabase Edge Function
 * (supabase/functions/contact). The marketing site is a static export, so
 * there is no Next.js route to call. NEXT_PUBLIC_CONTACT_ENDPOINT overrides it
 * for `supabase functions serve` during local testing.
 */
export function contactEndpoint(): string {
  const override = process.env.NEXT_PUBLIC_CONTACT_ENDPOINT;
  if (override) return override;
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  return `${base}/functions/v1/contact`;
}

type Status =
  | { state: "idle" }
  | { state: "sending" }
  | { state: "sent" }
  | { state: "error"; message: string };

const FALLBACK_ERROR = "We couldn't send your message. Please try again, or email contact@butwalhacks.com.";

export function EnhancedContactForm() {
  const searchParams = useSearchParams();
  const initial = TOPICS.some((t) => t.value === searchParams.get("topic"))
    ? (searchParams.get("topic") as (typeof TOPICS)[number]["value"])
    : "general";
  const [topic, setTopic] = useState<string>(initial);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>({ state: "idle" });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (status.state === "sending") return;
    setStatus({ state: "sending" });
    try {
      const res = await fetch(contactEndpoint(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, name, email, subject, message, website }),
      });
      const body: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const serverMessage =
          typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
            ? body.error
            : FALLBACK_ERROR;
        // Keep everything the person typed so they can retry.
        setStatus({ state: "error", message: serverMessage });
        return;
      }
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
      setStatus({ state: "sent" });
    } catch {
      setStatus({ state: "error", message: FALLBACK_ERROR });
    }
  };

  const active = TOPICS.find((t) => t.value === topic) ?? TOPICS[0];
  const sending = status.state === "sending";

  if (status.state === "sent") {
    return (
      <div role="status" aria-live="polite" className="rounded-xl border border-status-green/20 bg-status-green/5 p-8 text-center">
        <p className="text-lg font-medium text-status-green">
          Thanks for reaching out{topic !== "general" ? ` about ${active.label.toLowerCase()}` : ""}! Your message is on its way and we&apos;ll get back to you soon.
        </p>
        <button
          type="button"
          onClick={() => setStatus({ state: "idle" })}
          className="mt-4 text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-red"
        >
          Send another message
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" aria-busy={sending}>
      {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
      <div aria-hidden="true" className="sr-only">
        <label htmlFor="website">Website</label>
        <input
          id="website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>
      {/* Locked while sending, so nothing typed now can be lost when the form clears on success. */}
      <fieldset disabled={sending} className="m-0 min-w-0 space-y-6 border-0 p-0">
      <div>
        <label htmlFor="topic" className="mb-1 block text-sm font-medium text-foreground">
          I&apos;m contacting about
        </label>
        <select
          id="topic"
          name="topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-foreground focus:outline-none focus:ring-2 focus:ring-primary-red"
        >
          {TOPICS.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
        {topic === "sponsor" && (
          <p className="mt-2 text-sm text-secondary">
            Sponsors usually start at the <Link href="/support" className="font-semibold text-primary underline underline-offset-4 hover:text-primary-red">prospectus</Link> for the tiers. For the CyberUtsav 3.0 Lumbini proposal, send this form or email {SPONSOR_EMAIL}.
          </p>
        )}
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="mb-1 block text-sm font-medium text-foreground">
            Name
          </label>
          <input
            id="name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={100}
            autoComplete="name"
            type="text"
            required
            className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary-red"
            placeholder="Your name"
          />
        </div>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-foreground">
            Email
          </label>
          <input
            id="email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            autoComplete="email"
            type="email"
            required
            className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary-red"
            placeholder="you@example.com"
          />
        </div>
      </div>
      <div>
        <label htmlFor="subject" className="mb-1 block text-sm font-medium text-foreground">
          Subject
        </label>
        <input
          id="subject"
          name="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          minLength={3}
          maxLength={150}
          type="text"
          required
          className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary-red"
          placeholder="How can we help?"
        />
      </div>
      <div>
        <label htmlFor="message" className="mb-1 block text-sm font-medium text-foreground">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          minLength={10}
          maxLength={5000}
          required
          rows={5}
          className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary-red"
          placeholder={active.hint}
        />
      </div>
      </fieldset>
      <p role="status" aria-live="polite" className={status.state === "error" ? "text-sm font-medium text-status-red" : "sr-only"}>
        {status.state === "error" ? status.message : sending ? "Sending your message…" : ""}
      </p>
      <button
        type="submit"
        disabled={sending}
        className="rounded-full bg-deep-red px-8 py-3 font-semibold text-white transition-colors hover:bg-dark-red disabled:cursor-not-allowed disabled:opacity-60"
      >
        {sending ? "Sending…" : "Send Message"}
      </button>
    </form>
  )
}
