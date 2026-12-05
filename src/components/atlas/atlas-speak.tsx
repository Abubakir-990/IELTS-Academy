"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  ClipboardCheck,
  Flame,
  GraduationCap,
  Heart,
  Keyboard,
  Laugh,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Mic,
  Play,
  Rocket,
  SendHorizontal,
  Square,
  Swords,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  ATLAS_PERSONAS,
  PERSONA_GROUPS,
  getPersona,
  languagePhase,
  type AtlasLanguage,
  type AtlasPersona,
  type LanguagePhase,
  type PersonaGroup,
} from "@/config/atlas-personas";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { formatRelative } from "@/lib/utils/format";

const ICONS: Record<AtlasPersona["icon"], LucideIcon> = { Flame, Heart, Laugh, Swords, GraduationCap, Rocket, ClipboardCheck };
const MAX_SECONDS = 60;
const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
const LANGS: { id: AtlasLanguage; label: string; short: string }[] = [
  { id: "uz", label: "O'zbekcha", short: "UZ" },
  { id: "ru", label: "Русский", short: "RU" },
  { id: "en", label: "English", short: "EN" },
];
const CORRECTION_LABEL: Record<AtlasPersona["corrections"], string> = {
  every: "Corrects every mistake",
  gentle: "Gentle corrections",
  never_mid_flow: "No interruptions",
};
const PHASES: { id: LanguagePhase; label: string }[] = [
  { id: "warmup", label: "Warm-up" },
  { id: "nudge", label: "Switching" },
  { id: "english", label: "English time" },
];

type Status = "idle" | "starting" | "listening" | "thinking" | "speaking";

interface Bubble {
  id: string;
  role: "user" | "assistant";
  text: string;
  corrections?: { said: string; better: string; why: string }[];
  hint?: string;
  audioUrl?: string;
}

export interface VoiceConversationSummary {
  id: string;
  persona: string | null;
  language: AtlasLanguage;
  updatedAt: string;
}

interface TurnResponse {
  conversationId: string;
  transcript: string;
  reply: string;
  corrections: { said: string; better: string; why: string }[];
  hint: string;
  phase: LanguagePhase;
  learnerTurns: number;
  audio: { base64: string; mimeType: string } | null;
  voiceError: string | null;
}

/** Wall-clock helper kept outside components (used only in event handlers). */
const nowMs = () => Date.now();

function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
}

function base64ToUrl(base64: string, mime: string): string {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: mime }));
}

/** A few ms of silent WAV, played inside a click so mobile browsers allow later playback. */
function silentWavUrl(): string {
  const buf = new ArrayBuffer(46);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 38, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, 2, true); v.setUint16(44, 0, true);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

function PersonaAvatar({ persona, size = "md", className }: { persona: AtlasPersona; size?: "sm" | "md" | "lg"; className?: string }) {
  const Icon = ICONS[persona.icon];
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ring-1 ring-white/20",
        persona.gradient,
        size === "sm" && "size-9 rounded-xl",
        size === "md" && "size-14",
        size === "lg" && "size-20 rounded-3xl",
        className,
      )}
    >
      <Icon className={cn(size === "sm" ? "size-4" : size === "md" ? "size-7" : "size-9")} />
    </span>
  );
}

export function AtlasSpeak({
  aiConfigured,
  voiceConfigured,
  defaultLanguage,
  quota,
  recent,
  resume,
}: {
  aiConfigured: boolean;
  voiceConfigured: boolean;
  defaultLanguage: AtlasLanguage;
  quota: { used: number; limit: number };
  recent: VoiceConversationSummary[];
  resume: { id: string; persona: string; language: AtlasLanguage; learnerTurns: number; messages: { id: string; role: "user" | "assistant"; content: string }[] } | null;
}) {
  const router = useRouter();
  const [language, setLanguage] = useState<AtlasLanguage>(resume?.language ?? defaultLanguage);
  const [group, setGroup] = useState<PersonaGroup | "all">("all");
  const [persona, setPersona] = useState<AtlasPersona | null>(resume ? (getPersona(resume.persona) ?? null) : null);
  const [conversationId, setConversationId] = useState<string | null>(resume?.id ?? null);
  const [bubbles, setBubbles] = useState<Bubble[]>(() => (resume?.messages ?? []).map((m) => ({ id: m.id, role: m.role, text: m.content })));
  const [learnerTurns, setLearnerTurns] = useState(resume?.learnerTurns ?? 0);
  const [status, setStatus] = useState<Status>("idle");
  const [used, setUsed] = useState(quota.used);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [voiceNote, setVoiceNote] = useState<string | null>(voiceConfigured ? null : "Voice replies aren't configured on this server, so Atlas answers in text.");

  const audioEl = useRef<HTMLAudioElement | null>(null);
  const unlocked = useRef(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const cancelled = useRef(false);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const raf = useRef<number | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const urls = useRef<string[]>([]);
  const bottom = useRef<HTMLDivElement>(null);

  const remaining = Math.max(0, quota.limit - used);
  const effectiveLanguage: AtlasLanguage = persona?.englishOnly ? "en" : language;
  const nextPhase = languagePhase(effectiveLanguage, learnerTurns, persona?.englishOnly);
  const busy = status === "starting" || status === "thinking";

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [bubbles, status]);

  const stopMeters = useCallback(() => {
    if (tick.current) clearInterval(tick.current);
    if (raf.current) cancelAnimationFrame(raf.current);
    tick.current = null;
    raf.current = null;
    void audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setLevel(0);
  }, []);

  useEffect(() => {
    const created = urls.current;
    return () => {
      cancelled.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
      stopMeters();
      audioEl.current?.pause();
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [stopMeters]);

  const unlockAudio = () => {
    if (unlocked.current) return;
    unlocked.current = true;
    const el = (audioEl.current ??= new Audio());
    const url = silentWavUrl();
    urls.current.push(url);
    el.src = url;
    void el.play().catch(() => {});
  };

  const play = (url: string) => {
    const el = (audioEl.current ??= new Audio());
    el.onended = () => setStatus((s) => (s === "speaking" ? "idle" : s));
    el.onerror = () => setStatus((s) => (s === "speaking" ? "idle" : s));
    el.src = url;
    setStatus("speaking");
    el.play().catch(() => {
      setStatus("idle");
      toast.message("Tap the play button on Atlas's message to hear it.");
    });
  };

  const stopSpeaking = () => {
    audioEl.current?.pause();
    setStatus("idle");
  };

  const send = async (payload: { start?: boolean; audio?: Blob; text?: string }, forPersona = persona, convId = conversationId) => {
    if (!forPersona) return;
    setStatus(payload.start ? "starting" : "thinking");
    const fd = new FormData();
    fd.set("persona", forPersona.id);
    fd.set("language", forPersona.englishOnly ? "en" : language);
    if (convId) fd.set("conversationId", convId);
    if (payload.start) fd.set("start", "1");
    if (payload.text) fd.set("text", payload.text);
    if (payload.audio) fd.set("audio", payload.audio, `answer.${payload.audio.type.includes("mp4") ? "m4a" : payload.audio.type.includes("ogg") ? "ogg" : "webm"}`);
    try {
      const res = await fetch("/api/atlas/voice", { method: "POST", body: fd });
      const json = (await res.json().catch(() => ({}))) as Partial<TurnResponse> & { error?: string };
      if (!res.ok || !json.reply || !json.conversationId) throw new Error(json.error ?? "Atlas couldn't reply. Please try again.");
      const data = json as TurnResponse;
      if (!convId) {
        setConversationId(data.conversationId);
        router.replace(`/dashboard/ai-tutor/speak?c=${data.conversationId}`, { scroll: false });
      }
      const audioUrl = data.audio ? base64ToUrl(data.audio.base64, data.audio.mimeType) : undefined;
      if (audioUrl) urls.current.push(audioUrl);
      setVoiceNote(data.voiceError);
      setBubbles((b) => [
        ...b,
        ...(data.transcript ? [{ id: `u-${nowMs()}`, role: "user" as const, text: data.transcript, corrections: data.corrections }] : []),
        { id: `a-${nowMs()}`, role: "assistant" as const, text: data.reply, hint: data.hint || undefined, audioUrl },
      ]);
      if (data.transcript) setUsed((u) => u + 1);
      setLearnerTurns(data.learnerTurns);
      if (payload.audio && !data.transcript) toast.message("Atlas couldn't hear you clearly — try again a bit closer to the mic.");
      if (audioUrl) play(audioUrl);
      else setStatus("idle");
    } catch (e) {
      toast.error((e as Error).message);
      setStatus("idle");
    }
  };

  const choosePersona = (p: AtlasPersona) => {
    if (!aiConfigured) return toast.error("Atlas is unavailable because AI isn't configured on this server.");
    if (remaining === 0) return toast.error("You've used today's Atlas Speak turns on your plan.");
    unlockAudio();
    setPersona(p);
    setConversationId(null);
    setBubbles([]);
    setLearnerTurns(0);
    void send({ start: true }, p, null);
  };

  const startRecording = async () => {
    if (busy || status === "listening") return;
    if (remaining === 0) return toast.error("You've used today's Atlas Speak turns on your plan.");
    unlockAudio();
    if (status === "speaking") stopSpeaking();
    const mimeType = pickMime();
    if (!mimeType || !navigator.mediaDevices?.getUserMedia) return toast.error("Recording isn't supported in this browser. Try Chrome, Edge, Firefox or Safari — or type instead.");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return toast.error("Microphone access was blocked. Allow it in your browser's site settings, or type instead.");
    }
    chunks.current = [];
    cancelled.current = false;
    const rec = new MediaRecorder(stream.current, { mimeType, audioBitsPerSecond: 48_000 });
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => {
      stopMeters();
      if (cancelled.current) return setStatus("idle");
      const blob = new Blob(chunks.current, { type: mimeType.split(";")[0] });
      if (blob.size < 1200) {
        setStatus("idle");
        return toast.message("That was very short — hold on and say a full sentence.");
      }
      void send({ audio: blob });
    };
    recorder.current = rec;
    rec.start(250);
    setSeconds(0);
    setStatus("listening");
    const started = nowMs();
    tick.current = setInterval(() => {
      const s = Math.floor((nowMs() - started) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS && rec.state === "recording") rec.stop();
    }, 250);
    try {
      const ctx = new AudioContext();
      audioCtx.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream.current).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const loop = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const x of data) sum += ((x - 128) / 128) ** 2;
        setLevel(Math.min(1, Math.sqrt(sum / data.length) * 4));
        raf.current = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      /* the meter is decorative */
    }
  };

  const stopRecording = (cancel = false) => {
    cancelled.current = cancel;
    if (recorder.current?.state === "recording") recorder.current.stop();
    else stopMeters();
  };

  const sendTyped = () => {
    const text = typed.trim();
    if (!text || busy) return;
    if (remaining === 0) return toast.error("You've used today's Atlas Speak turns on your plan.");
    unlockAudio();
    setTyped("");
    void send({ text });
  };

  const leave = () => {
    stopRecording(true);
    stopSpeaking();
    setPersona(null);
    setConversationId(null);
    setBubbles([]);
    router.replace("/dashboard/ai-tutor/speak", { scroll: false });
    router.refresh();
  };

  const visible = useMemo(() => (group === "all" ? ATLAS_PERSONAS : ATLAS_PERSONAS.filter((p) => p.group === group)), [group]);

  // ---------------------------------------------------------------- gallery
  if (!persona) {
    return (
      <div className="space-y-8">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-fuchsia-950 p-6 text-white sm:p-10">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-fuchsia-500/30 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 left-10 size-72 rounded-full bg-sky-500/20 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium ring-1 ring-white/15">
                <AudioLines className="size-3.5" /> Atlas Speak · voice practice
              </p>
              <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Talk it out. Out loud.</h1>
              <p className="mt-3 text-[15px] leading-relaxed text-white/75">
                Pick a personality and just talk. Atlas starts in your language to warm you up, then steadily moves you into
                English — with corrections, ready-made phrases and real voices.
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-white/60">Start in</p>
              <div role="radiogroup" aria-label="Starting language" className="inline-flex rounded-2xl bg-white/10 p-1 ring-1 ring-white/15">
                {LANGS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={language === l.id}
                    onClick={() => setLanguage(l.id)}
                    className={cn("rounded-xl px-4 py-2 text-sm font-medium transition", language === l.id ? "bg-white text-slate-900 shadow" : "text-white/80 hover:text-white")}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-white/60">{remaining} of {quota.limit} voice turns left today</p>
            </div>
          </div>
        </section>

        {!aiConfigured && <p className="rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm">Atlas is unavailable because AI isn&apos;t configured on this server.</p>}

        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Persona categories">
          {[{ id: "all" as const, label: "All", hint: "" }, ...PERSONA_GROUPS].map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={group === g.id}
              onClick={() => setGroup(g.id)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm font-medium transition",
                group === g.id ? "border-transparent bg-foreground text-background" : "border-border bg-surface hover:border-foreground/30",
              )}
            >
              {g.label}
            </button>
          ))}
          {group !== "all" && <span className="text-sm text-muted-foreground">{PERSONA_GROUPS.find((g) => g.id === group)?.hint}</span>}
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => choosePersona(p)}
                disabled={!aiConfigured}
                className="group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", p.gradient)} />
                <span aria-hidden className={cn("pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-gradient-to-br opacity-10 blur-2xl transition group-hover:opacity-25", p.gradient)} />
                <div className="flex items-start gap-4">
                  <PersonaAvatar persona={p} />
                  <div className="min-w-0">
                    <p className="text-lg font-semibold leading-tight">{p.name}</p>
                    <p className="text-sm font-medium text-muted-foreground">{p.title[language]}</p>
                  </div>
                </div>
                <p className="mt-4 font-medium">{p.tagline}</p>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{p.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">{CORRECTION_LABEL[p.corrections]}</span>
                  {p.englishOnly && <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-medium text-primary">English only</span>}
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  Start talking <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                </span>
              </button>
            </li>
          ))}
        </ul>

        {recent.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Pick up where you left off</h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((c) => {
                const p = getPersona(c.persona ?? "");
                if (!p) return null;
                return (
                  <li key={c.id}>
                    <Link href={`/dashboard/ai-tutor/speak?c=${c.id}`} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 transition hover:border-primary/40">
                      <PersonaAvatar persona={p} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.name} · {p.title.en}</p>
                        <p className="text-xs text-muted-foreground">{formatRelative(c.updatedAt)} · {LANGS.find((l) => l.id === c.language)?.short}</p>
                      </div>
                      <ArrowRight className="size-4 text-muted-foreground" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <p className="text-center text-xs text-muted-foreground">
          Voices are AI-generated. Atlas can make mistakes, and any band it mentions is an unofficial estimate. Your audio is
          transcribed and not stored; transcripts are saved so you can continue later.
        </p>
      </div>
    );
  }

  // ---------------------------------------------------------------- session
  const statusText: Record<Status, string> = {
    idle: bubbles.length ? "Tap the mic and answer" : "Getting ready…",
    starting: `${persona.name} is joining…`,
    listening: `Listening… ${seconds}s / ${MAX_SECONDS}s — tap to send`,
    thinking: `${persona.name} is thinking…`,
    speaking: `${persona.name} is speaking — tap to interrupt`,
  };

  return (
    <div className="grid gap-4 lg:h-[calc(100dvh-7.5rem)] lg:grid-cols-[minmax(320px,400px)_1fr]">
      {/* Stage */}
      <section className={cn("relative flex flex-col overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-white", persona.gradient)}>
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/25" />
        <div className="relative flex items-center justify-between gap-2">
          <button type="button" onClick={leave} className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1.5 text-xs font-medium backdrop-blur hover:bg-black/35">
            <ArrowLeft className="size-3.5" /> Change partner
          </button>
          <Link href="/dashboard/ai-tutor" className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1.5 text-xs font-medium backdrop-blur hover:bg-black/35">
            <MessageSquareText className="size-3.5" /> Text chat
          </Link>
        </div>

        <div className="relative flex flex-1 flex-col items-center justify-center py-8 text-center">
          <div className="relative flex size-44 items-center justify-center sm:size-52">
            {status === "speaking" && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-white/20" />}
            {status === "listening" && (
              <span aria-hidden className="absolute inset-0 rounded-full bg-white/20 transition-transform duration-75" style={{ transform: `scale(${1 + level * 0.35})` }} />
            )}
            <span aria-hidden className="absolute inset-4 rounded-full bg-white/10 ring-1 ring-white/30 backdrop-blur" />
            <PersonaAvatar persona={persona} size="lg" className="relative ring-4 ring-white/30" />
          </div>
          <h1 className="mt-5 text-2xl font-bold">{persona.name}</h1>
          <p className="text-sm text-white/80">{persona.title[effectiveLanguage]} · {persona.tagline}</p>
          <p className="mt-4 min-h-5 text-sm font-medium" aria-live="polite">{statusText[status]}</p>
        </div>

        {!persona.englishOnly && language !== "en" && (
          <ol className="relative mb-4 grid grid-cols-3 gap-1.5" aria-label="Language progress">
            {PHASES.map((ph, i) => {
              const idx = PHASES.findIndex((x) => x.id === nextPhase);
              return (
                <li key={ph.id} className="space-y-1 text-center">
                  <span className={cn("block h-1.5 rounded-full", i <= idx ? "bg-white" : "bg-white/25")} />
                  <span className={cn("text-[11px]", i === idx ? "font-semibold" : "text-white/70")}>{ph.label}</span>
                </li>
              );
            })}
          </ol>
        )}

        <div className="relative flex items-center justify-center gap-4">
          {status === "listening" && (
            <button type="button" onClick={() => stopRecording(true)} className="flex size-11 items-center justify-center rounded-full bg-black/30 backdrop-blur hover:bg-black/40" aria-label="Cancel recording">
              <X className="size-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => (status === "listening" ? stopRecording() : status === "speaking" ? stopSpeaking() : void startRecording())}
            disabled={busy || !aiConfigured}
            aria-label={status === "listening" ? "Stop and send" : status === "speaking" ? "Stop Atlas speaking" : "Start speaking"}
            className={cn(
              "flex size-20 items-center justify-center rounded-full bg-white text-slate-900 shadow-2xl transition hover:scale-105 active:scale-95 disabled:opacity-60",
              status === "listening" && "bg-red-500 text-white",
            )}
          >
            {busy ? <Loader2 className="size-8 animate-spin" /> : status === "listening" ? <Square className="size-7 fill-current" /> : status === "speaking" ? <Volume2 className="size-8" /> : <Mic className="size-8" />}
          </button>
          <button
            type="button"
            onClick={() => setTyping((t) => !t)}
            className={cn("flex size-11 items-center justify-center rounded-full backdrop-blur", typing ? "bg-white text-slate-900" : "bg-black/30 hover:bg-black/40")}
            aria-label="Type instead"
            aria-pressed={typing}
          >
            <Keyboard className="size-5" />
          </button>
        </div>
        <p className="relative mt-3 text-center text-[11px] text-white/70">{remaining}/{quota.limit} voice turns left today</p>
      </section>

      {/* Transcript */}
      <section className="flex min-h-[420px] flex-col overflow-hidden rounded-3xl border border-border bg-surface">
        <header className="flex items-center gap-3 border-b border-border px-4 py-3">
          <PersonaAvatar persona={persona} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Conversation</p>
            <p className="truncate text-xs text-muted-foreground">
              {persona.englishOnly || language === "en" ? "English only" : nextPhase === "english" ? "English time — answer in English" : nextPhase === "nudge" ? "Try answering in English now" : "Warm-up in your language"}
            </p>
          </div>
        </header>
        {voiceNote && <p className="border-b border-border bg-warning-soft px-4 py-2 text-xs">{voiceNote}</p>}
        <div className="flex-1 overflow-y-auto px-4 py-5 scrollbar-thin" aria-live="polite">
          <ol className="mx-auto max-w-2xl space-y-4">
            {bubbles.map((b) => (
              <li key={b.id} className={cn("flex gap-2.5", b.role === "user" && "justify-end")}>
                {b.role === "assistant" && <PersonaAvatar persona={persona} size="sm" className="mt-0.5 size-7 rounded-lg [&_svg]:size-3.5" />}
                <div className={cn("max-w-[85%] space-y-2")}>
                  <div className={cn("rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed", b.role === "user" ? "bg-primary text-white" : "bg-muted/70")}>
                    <p className="whitespace-pre-wrap">{b.text}</p>
                    {b.role === "assistant" && b.audioUrl && (
                      <button type="button" onClick={() => play(b.audioUrl!)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
                        <Play className="size-3" /> Replay
                      </button>
                    )}
                  </div>
                  {b.corrections?.map((c, i) => (
                    <div key={i} className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                      <p>
                        <span className="line-through decoration-red-500/70">{c.said}</span> → <span className="font-semibold">{c.better}</span>
                      </p>
                      {c.why && <p className="mt-0.5 text-xs opacity-80">{c.why}</p>}
                    </div>
                  ))}
                  {b.hint && (
                    <button
                      type="button"
                      onClick={() => {
                        setTyping(true);
                        setTyped(b.hint!);
                      }}
                      className="flex w-full items-start gap-2 rounded-xl border border-dashed border-primary/40 bg-primary-soft/40 px-3 py-2 text-left text-sm hover:bg-primary-soft"
                    >
                      <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span><span className="font-medium">Try saying:</span> {b.hint}</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
            {busy && (
              <li className="flex gap-2.5">
                <PersonaAvatar persona={persona} size="sm" className="mt-0.5 size-7 rounded-lg [&_svg]:size-3.5" />
                <span className="inline-flex gap-1 rounded-2xl bg-muted/70 px-4 py-3" aria-label="Atlas is thinking">
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
                </span>
              </li>
            )}
            <div ref={bottom} />
          </ol>
        </div>
        {typing && (
          <form
            className="border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              sendTyped();
            }}
          >
            <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-xl border border-input bg-background px-3 py-1.5 focus-within:ring-2 focus-within:ring-ring/40">
              <label htmlFor="speak-typed" className="sr-only">Type your answer</label>
              <input
                id="speak-typed"
                value={typed}
                onChange={(e) => setTyped(e.target.value.slice(0, 1000))}
                placeholder="Type your answer (speaking is better practice!)"
                className="h-9 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
                autoComplete="off"
              />
              <Button type="submit" size="icon" disabled={!typed.trim() || busy} aria-label="Send"><SendHorizontal /></Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
