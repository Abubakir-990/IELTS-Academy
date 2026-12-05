"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowUp, AudioLines, Bot, MessageSquarePlus, PanelLeft, Pencil, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/ui/markdown";
import { NativeSelect } from "@/components/ui/form-controls";
import { cn } from "@/lib/utils/cn";
import { formatRelative } from "@/lib/utils/format";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}
export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}
type Lang = "en" | "uz" | "ru";

const SUGGESTIONS: Record<Lang, string[]> = {
  en: [
    "Explain the difference between TRUE/FALSE/NOT GIVEN and YES/NO/NOT GIVEN.",
    "Give me 5 linking words for Task 2 with example sentences.",
    "How should I structure a Task 1 line graph report?",
    "Make a 5-question present perfect quiz for me.",
    "Ask me a Part 3 question about technology and give feedback on my answer.",
    "What should I focus on this week to reach my target band?",
  ],
  uz: [
    "TRUE/FALSE/NOT GIVEN va YES/NO/NOT GIVEN farqini tushuntiring.",
    "Writing Task 2 uchun 5 ta bog'lovchi so'z va misollar bering.",
    "Task 1 grafigini qanday tuzilishda yozish kerak?",
    "Maqsadimga erishish uchun bu hafta nimaga e'tibor berishim kerak?",
  ],
  ru: [
    "Объясни разницу между TRUE/FALSE/NOT GIVEN и YES/NO/NOT GIVEN.",
    "Дай 5 связующих слов для Task 2 с примерами.",
    "Как структурировать отчёт по линейному графику в Task 1?",
    "На чём мне сосредоточиться на этой неделе, чтобы достичь цели?",
  ],
};
const PLACEHOLDER: Record<Lang, string> = { en: "Ask Atlas anything about IELTS…", uz: "Atlasdan IELTS haqida so'rang…", ru: "Спросите Atlas об IELTS…" };

export function TutorChat({
  conversations,
  activeId,
  initialMessages,
  defaultLanguage,
  aiConfigured,
  quota,
}: {
  conversations: ConversationSummary[];
  activeId: string | null;
  initialMessages: ChatMessage[];
  defaultLanguage: Lang;
  aiConfigured: boolean;
  quota: { used: number; limit: number };
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [input, setInput] = useState("");
  const [lang, setLang] = useState<Lang>(defaultLanguage);
  const [streaming, setStreaming] = useState(false);
  const [used, setUsed] = useState(quota.used);
  const [showList, setShowList] = useState(false);
  const conversationId = useRef(activeId);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const remaining = Math.max(0, quota.limit - used);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || streaming) return;
    if (remaining === 0) {
      toast.error("You've reached today's message limit for your plan.");
      return;
    }
    setInput("");
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: message };
    const botId = `a-${Date.now()}`;
    setMessages((m) => [...m, userMsg, { id: botId, role: "assistant", content: "" }]);
    setStreaming(true);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const res = await fetch("/api/tutor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: conversationId.current ?? undefined, message, language: lang }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Atlas couldn't reply. Please try again.");
      }
      setUsed((u) => u + 1);
      const newId = res.headers.get("X-Conversation-Id");
      const isNew = !conversationId.current && newId;
      if (newId) conversationId.current = newId;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((m) => m.map((x) => (x.id === botId ? { ...x, content: acc } : x)));
      }
      if (isNew) router.replace(`/dashboard/ai-tutor?c=${newId}`, { scroll: false });
      else router.refresh();
    } catch (e) {
      if ((e as Error).name === "AbortError") {
        setMessages((m) => m.map((x) => (x.id === botId && !x.content ? { ...x, content: "_Stopped._" } : x)));
      } else {
        setMessages((m) => m.filter((x) => x.id !== botId));
        toast.error((e as Error).message);
        setInput(message);
      }
    } finally {
      setStreaming(false);
      abort.current = null;
      textarea.current?.focus();
    }
  };

  const rename = async (c: ConversationSummary) => {
    const title = window.prompt("Rename conversation", c.title)?.trim();
    if (!title || title === c.title) return;
    const res = await fetch(`/api/tutor/conversations/${c.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
    if (!res.ok) toast.error("Could not rename.");
    router.refresh();
  };
  const remove = async (c: ConversationSummary) => {
    if (!window.confirm(`Delete "${c.title}"? This can't be undone.`)) return;
    const res = await fetch(`/api/tutor/conversations/${c.id}`, { method: "DELETE" });
    if (!res.ok) return toast.error("Could not delete.");
    if (c.id === activeId) router.push("/dashboard/ai-tutor");
    else router.refresh();
  };

  return (
    <div className="flex h-[calc(100dvh-9rem)] min-h-[520px] overflow-hidden rounded-xl border border-border bg-surface lg:h-[calc(100dvh-7.5rem)]">
      {/* Conversation list */}
      <aside className={cn("w-72 shrink-0 flex-col border-r border-border bg-surface-2/50", showList ? "flex" : "hidden md:flex")}>
        <div className="p-3">
          <Button asChild variant="secondary" className="w-full justify-start">
            <Link href="/dashboard/ai-tutor"><MessageSquarePlus /> New conversation</Link>
          </Button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 pb-3 scrollbar-thin" aria-label="Conversations">
          {conversations.length === 0 && <p className="px-2 text-sm text-muted-foreground">No conversations yet.</p>}
          <ul className="space-y-0.5">
            {conversations.map((c) => (
              <li key={c.id} className={cn("group flex items-center rounded-lg", c.id === activeId ? "bg-primary-soft" : "hover:bg-muted")}>
                <Link href={`/dashboard/ai-tutor?c=${c.id}`} className="min-w-0 flex-1 px-2.5 py-2">
                  <p className={cn("truncate text-sm", c.id === activeId && "font-medium text-primary")}>{c.title}</p>
                  <p className="text-xs text-muted-foreground">{formatRelative(c.updatedAt)}</p>
                </Link>
                <div className="flex pr-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
                  <button type="button" onClick={() => rename(c)} className="rounded p-1.5 text-muted-foreground hover:text-foreground" aria-label={`Rename ${c.title}`}><Pencil className="size-3.5" /></button>
                  <button type="button" onClick={() => remove(c)} className="rounded p-1.5 text-muted-foreground hover:text-danger" aria-label={`Delete ${c.title}`}><Trash2 className="size-3.5" /></button>
                </div>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      {/* Chat */}
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div className="flex items-center gap-2">
            <button type="button" className="rounded-md p-1.5 hover:bg-muted md:hidden" onClick={() => setShowList((s) => !s)} aria-label="Toggle conversations">
              <PanelLeft className="size-4" />
            </button>
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-white"><Bot className="size-4" /></span>
            <div>
              <p className="text-sm font-semibold leading-tight">Atlas</p>
              <p className="text-xs text-muted-foreground">Your AI IELTS tutor</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/ai-tutor/speak"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
            >
              <AudioLines className="size-3.5" /> Speak with Atlas
            </Link>
            <span className="hidden text-xs text-muted-foreground lg:inline">{remaining}/{quota.limit} messages left today</span>
            <NativeSelect value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label="Reply language" className="h-8 w-auto text-sm">
              <option value="en">English</option>
              <option value="uz">O&apos;zbekcha</option>
              <option value="ru">Русский</option>
            </NativeSelect>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-5 scrollbar-thin" aria-live="polite">
          {messages.length === 0 ? (
            <div className="mx-auto flex max-w-xl flex-col items-center pt-6 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary"><Bot className="size-6" /></span>
              <h2 className="mt-3 text-lg font-semibold">How can I help you today?</h2>
              <p className="mt-1 text-sm text-muted-foreground">I know your target band and recent results, so I can tailor explanations, exercises and feedback to you.</p>
              <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
                {SUGGESTIONS[lang].map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} disabled={!aiConfigured || streaming} className="rounded-lg border border-border p-3 text-left text-sm hover:border-primary/50 hover:bg-primary-soft/40 disabled:opacity-50">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ol className="mx-auto max-w-3xl space-y-5">
              {messages.map((m) => (
                <li key={m.id} className={cn("flex gap-3", m.role === "user" && "justify-end")}>
                  {m.role === "assistant" && <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-white"><Bot className="size-3.5" /></span>}
                  <div className={cn("max-w-[85%] rounded-2xl px-4 py-2.5", m.role === "user" ? "bg-primary text-white" : "bg-muted/60")}>
                    {m.role === "user" ? (
                      <p className="whitespace-pre-wrap text-[15px]">{m.content}</p>
                    ) : m.content ? (
                      <Markdown text={m.content} />
                    ) : (
                      <span className="inline-flex gap-1 py-2" aria-label="Atlas is typing">
                        <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                        <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                        <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
                      </span>
                    )}
                  </div>
                </li>
              ))}
              <div ref={bottom} />
            </ol>
          )}
        </div>

        <form
          className="border-t border-border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          {!aiConfigured && <p className="mb-2 text-xs text-muted-foreground">Atlas is unavailable because AI isn&apos;t configured on this server.</p>}
          <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border border-input bg-background px-3 py-2 focus-within:ring-2 focus-within:ring-ring/40">
            <label htmlFor="tutor-input" className="sr-only">Message</label>
            <textarea
              id="tutor-input"
              ref={textarea}
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, 4000))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              placeholder={PLACEHOLDER[lang]}
              disabled={!aiConfigured}
              className="max-h-40 min-h-[2.25rem] flex-1 resize-none bg-transparent py-1.5 text-[15px] outline-none field-sizing-content placeholder:text-muted-foreground"
            />
            {streaming ? (
              <Button type="button" size="icon" variant="secondary" onClick={() => abort.current?.abort()} aria-label="Stop generating"><Square /></Button>
            ) : (
              <Button type="submit" size="icon" disabled={!input.trim() || !aiConfigured} aria-label="Send"><ArrowUp /></Button>
            )}
          </div>
          <p className="mx-auto mt-1.5 max-w-3xl text-center text-[11px] text-muted-foreground">Atlas can make mistakes. Band estimates are unofficial. Press Enter to send, Shift+Enter for a new line.</p>
        </form>
      </section>
    </div>
  );
}
