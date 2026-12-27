"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { X, Send, Loader2, Sparkles, MessageSquare } from "lucide-react";
import { Ballu, type BalluEmotion } from "@/components/mascot/ballu";
import { parsePolicyMarkdown } from "@/lib/policy-markdown";
import PolicyMarkdown, { renderInline } from "@/components/policy-markdown";
import { ReportProblemForm } from "@/components/report-problem";
import { cn } from "@/lib/utils";
import { APP_CREDENTIALS, appUrl } from "@/lib/app-origin";

// ─── Types ──────────────────────────────────────────────────────────

type Tab = "chat" | "feedback";

interface Message {
  role: "user" | "assistant";
  content: string;
  /** Optional mascot pose, so error bubbles can show the matching face. */
  mood?: BalluEmotion;
}

/**
 * Render an assistant reply.
 *
 * MrBallu answers in markdown (the system prompt asks for `[text](url)`
 * links, and the model freely uses **bold**, *italic*, headings and lists),
 * so the bubble must render it rather than dump the raw source. We reuse the
 * repo's own markdown parser + React renderer (see `@/lib/policy-markdown`
 * and `@/components/policy-markdown`): it emits real elements and never raw
 * HTML, so untrusted model output cannot inject markup.
 *
 * Two tweaks for the chat context:
 *  - The parser treats `#`/`##` as a document title and drops them; in a
 *    bubble every line is content, so promote them to `###` so they render.
 *  - Blocks are styled to the compact bubble scale via a wrapper class.
 */
function AssistantReply({ content }: { content: string }) {
  const promoted = content.replace(/^#{1,2}[ \t]/gm, "### ");
  const { blocks } = parsePolicyMarkdown(promoted, { extractVersion: false });

  // A single plain paragraph renders bare so tight one-liners don't get
  // wrapped in an extra <p> (which would double up on the bubble padding).
  if (blocks.length === 1 && blocks[0].kind === "paragraph") {
    return <>{renderInline(blocks[0].text)}</>;
  }

  return (
    <div className="[&>p]:my-1.5 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0 space-y-2 text-sm leading-relaxed">
      <PolicyMarkdown blocks={blocks} />
    </div>
  );
}

// Context-aware suggestion sets for onboarding surfaces.
// Keep the generic fallback set; overlay a flow-specific set when one is
// provided via the forced open path.

const CHAT_SUGGESTIONS: Record<string, string[]> = {
  default: [
    "What is Butwal Hacks?",
    "How do I join an event?",
    "What events are coming up?",
    "How can I sponsor?",
  ],
  hacker: [
    "How do I complete my profile?",
    "How does AI Team Match work?",
    "How do I submit a project?",
    "What are trust markers?",
  ],
  organizer: [
    "How do I create my first event?",
    "How do I issue a trust marker?",
    "How do I manage registrations?",
  ],
};

const CHAT_WELCOME: Message = {
  role: "assistant",
  content: "Hey there! I'm MrBallu. Ask me about Butwal Hacks, our events, programs, or how to get involved.",
};

// ─── Hooks ───────────────────────────────────────────────────────────

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return reduced;
}

// ─── Component ──────────────────────────────────────────────────────

export default function AssistantPanel({
  context,
}: {
  context?: "hacker" | "organizer";
} = {}) {
  const reducedMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("chat");

  const suggestionSet = CHAT_SUGGESTIONS[context ?? ""] ?? CHAT_SUGGESTIONS.default;

  // ── Chat state ──
  const [messages, setMessages] = useState<Message[]>([CHAT_WELCOME]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  // ── Shared refs ──
  const panelRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth" });
  }, [messages, reducedMotion]);

  // Focus input when tab changes
  useEffect(() => {
    if (!isOpen) return;
    requestAnimationFrame(() => {
      if (activeTab === "chat") chatInputRef.current?.focus();
      else panelRef.current?.querySelector("textarea")?.focus();
    });
  }, [isOpen, activeTab]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen]);

  // Focus trap
  useEffect(() => {
    if (!isOpen || !panelRef.current) return;
    const panel = panelRef.current;
    const handler = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const focusable = panel.querySelectorAll<HTMLElement>(
        'button, input:not([tabindex="-1"]), textarea, [tabindex]:not([tabindex="-1"])'
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    panel.addEventListener("keydown", handler);
    return () => panel.removeEventListener("keydown", handler);
  }, [isOpen]);

  // ── Chat handlers ──
  const handleChatSubmit = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || chatLoading) return;
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setChatInput("");
    setChatLoading(true);
    try {
      const res = await fetch(appUrl("/api/ai/chat"), {
        method: "POST",
        credentials: APP_CREDENTIALS,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(1).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "";
      const isRateLimit = errorMsg.includes("Too many") || errorMsg.includes("rate limit");
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: isRateLimit
          ? "You're sending messages too quickly. Please wait a moment before trying again."
          : "Sorry, I had trouble connecting. Please try again in a moment.",
        mood: isRateLimit ? "confused-frustrated" : "error-calm",
      }]);
    } finally {
      setChatLoading(false);
    }
  }, [chatLoading, messages]);

  const handleChatKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleChatSubmit(chatInput); }
  };

  return (
    <>
      {/* Toggle Button */}
      <button
        onClick={() => { setIsOpen(!isOpen); if (!isOpen) setActiveTab("chat"); }}
        aria-label={isOpen ? "Close assistant" : "Open assistant"}
        aria-expanded={isOpen}
        className={cn(
          // Sits above the mobile tab bar (bottom-0, ~64px tall + safe area);
          // on md+ the tab bar is gone and the button returns to the corner.
          "fixed bottom-24 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-all duration-300 md:bottom-6 md:right-6",
          // Above the cookie bar on phones; on md+ the bar leaves the corner free.
          "max-md:[body:has(#cookie-bar)_&]:bottom-48",
          // The same for the install box, which goes away while the chat is open.
          !isOpen && "max-md:[body:has(#install-box)_&]:bottom-48",
          isOpen
            ? "scale-90 bg-bh-red-action text-white ring-2 ring-bh-red-500/40"
            : "bg-surface border border-border text-primary hover:scale-110 hover:border-primary-red/50 outline-none focus-visible:ring-2 focus-visible:ring-bh-red-500/50 focus-visible:ring-offset-2"
        )}
      >
        {isOpen ? <X size={22} /> : <Ballu emotion="ai-logo" size={34} />}
      </button>

      {/* Backdrop */}
      {isOpen && (
        <div
          id="chat-backdrop"
          className={cn(
            "fixed inset-0 z-40 bg-black/30",
            reducedMotion ? "" : "animate-in fade-in duration-200"
          )}
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Assistant panel"
        className={cn(
          "fixed bottom-44 right-4 z-50 w-[380px] max-w-[calc(100vw-2rem)] md:bottom-24 md:right-6",
          reducedMotion
            ? cn(isOpen ? "opacity-100" : "opacity-0 pointer-events-none")
            : cn("transition-all duration-300",
               isOpen ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0 pointer-events-none")
        )}
      >
        <div className="bh-card overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.4)] flex flex-col max-h-[640px]">
          {/* Tabs */}
          <div className="flex border-b border-border">
            <button
              onClick={() => setActiveTab("chat")}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3.5 text-xs font-bold transition-all",
                activeTab === "chat"
                  ? "text-primary-red border-b-2 border-primary-red bg-primary-red/[0.03]"
                  : "text-muted-foreground hover:text-primary"
              )}
            >
              <Ballu emotion="ai-logo" size={18} />
              Chat
            </button>
            <button
              onClick={() => setActiveTab("feedback")}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3.5 text-xs font-bold transition-all",
                activeTab === "feedback"
                  ? "text-primary-red border-b-2 border-primary-red bg-primary-red/[0.03]"
                  : "text-muted-foreground hover:text-primary"
              )}
            >
              Report a problem
            </button>
          </div>

          {/* ── Chat Tab ── */}
          {activeTab === "chat" && (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[300px] max-h-[400px] custom-scrollbar">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex gap-2.5",
                      reducedMotion ? "" : "animate-in fade-in slide-in-from-bottom-2 duration-200",
                      msg.role === "user" && "flex-row-reverse"
                    )}
                  >
                    <div className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                      msg.role === "assistant" ? "bg-primary-red/10 text-primary-red" : "bg-surface-hover text-muted-foreground"
                    )}>
                      {msg.role === "assistant" ? <Ballu emotion={msg.mood ?? "ai-logo"} size={18} /> : <MessageSquare className="w-3.5 h-3.5" />}
                    </div>
                    <div className={cn(
                      "max-w-[80%] px-3.5 py-2.5 rounded-lg text-sm leading-relaxed",
                      msg.role === "assistant"
                        ? "bg-surface-hover border border-border text-primary rounded-bl-md"
                        : "bg-bh-red-action text-white rounded-br-md"
                    )}>
                      {msg.role === "assistant" ? (
                        <AssistantReply content={msg.content} />
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>
                  </div>
                ))}

                {chatLoading && (
                  <div className={cn("flex gap-2.5", reducedMotion ? "" : "animate-in fade-in duration-200")}>
                    <div className="w-7 h-7 rounded-full bg-primary-red/10 flex items-center justify-center shrink-0">
                      <Ballu emotion="think-loading" size={20} />
                    </div>
                    <div className="bg-surface-hover border border-border rounded-lg rounded-bl-md px-4 py-3 space-y-2">
                      <div className="flex gap-1" role="status" aria-label="Bot is thinking">
                        {[0, 1, 2].map((i) => (
                          <span key={i} className={cn(
                            "w-2 h-2 rounded-full bg-text-muted/40",
                            reducedMotion ? "" : "animate-bh-typing",
                            i === 1 && "[animation-delay:160ms]",
                            i === 2 && "[animation-delay:320ms]"
                          )} />
                        ))}
                      </div>
                      <p className="text-[10px] text-muted-foreground font-mono tracking-wider">Thinking...</p>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Suggestions */}
              {messages.length <= 2 && !chatLoading && (
                <div className="px-4 pb-2">
                  <div className="flex justify-center mb-2">
                    <Ballu emotion="waving" size={48} />
                  </div>
                  <p className="text-[10px] font-mono text-muted-foreground mb-2">
                    Suggested questions
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestionSet.map((s) => (
                      <button
                        key={s}
                        onClick={() => handleChatSubmit(s)}
                        className="px-2.5 py-1 rounded-full bg-surface-hover border border-border text-[10px] text-muted-foreground hover:text-primary hover:border-primary-red/30 transition-all"
                      >
                        <Sparkles className="w-2.5 h-2.5 inline-block mr-1" />
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Chat Input */}
              <div className="border-t border-border px-4 py-3">
                <div className="flex items-center gap-2 bg-background/50 rounded-lg border border-border px-3 py-1.5 focus-within:border-bh-red-500/50 transition-all">
                  <input
                    ref={chatInputRef}
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={handleChatKeyDown}
                    placeholder="Ask MrBallu..."
                    aria-label="Chat message"
                    className="flex-1 bg-transparent text-sm text-primary placeholder:text-muted-foreground outline-none"
                    disabled={chatLoading}
                  />
                  <button
                    onClick={() => handleChatSubmit(chatInput)}
                    disabled={!chatInput.trim() || chatLoading}
                    aria-label="Send message"
                    className="min-w-[44px] min-h-[44px] p-1.5 rounded-lg bg-bh-red-action text-white hover:bg-deep-red transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center"
                  >
                    {chatLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[9px] text-muted-foreground text-center mt-1.5">Powered by Groq</p>
              </div>
            </>
          )}

          {/* ── Report Tab ── */}
          {activeTab === "feedback" && (
            <div className="overflow-y-auto px-5 py-4">
              <ReportProblemForm />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
