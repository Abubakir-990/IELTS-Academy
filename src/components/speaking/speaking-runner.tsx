"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Mic, MicOff, Square, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Textarea } from "@/components/ui/form-controls";
import { cn } from "@/lib/utils/cn";

export interface SpeakingState {
  id: string;
  mode: "full" | "part1" | "part2" | "part3";
  status: string;
  currentPart: 1 | 2 | 3;
  turns: { part: 1 | 2 | 3; role: "examiner" | "candidate"; text: string }[];
  pending: { index: number; part: 1 | 2 | 3; text: string; limitSeconds: number } | null;
}

type Phase = "idle" | "prep" | "recording" | "uploading";
const PREP_SECONDS = 60;
const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];

function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
}

function clock(s: number) {
  const v = Math.max(0, Math.ceil(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
}

export function SpeakingRunner({ initial, aiConfigured }: { initial: SpeakingState; aiConfigured: boolean }) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [notes, setNotes] = useState("");
  const [speak, setSpeak] = useState(true);
  const [micError, setMicError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);

  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const raf = useRef<number | null>(null);
  const pending = state.pending;

  const stopTimers = () => {
    if (timer.current) clearInterval(timer.current);
    if (raf.current) cancelAnimationFrame(raf.current);
    timer.current = null;
    raf.current = null;
  };

  useEffect(
    () => () => {
      stopTimers();
      stream.current?.getTracks().forEach((t) => t.stop());
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    },
    [],
  );

  // Read each new examiner question aloud with the browser's speech synthesis.
  const pendingIndex = pending?.index;
  const pendingText = pending?.text;
  useEffect(() => {
    if (!speak || !pendingText || typeof window === "undefined" || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(pendingText.replace(/•/g, ""));
    u.lang = "en-GB";
    u.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return () => window.speechSynthesis.cancel();
  }, [pendingIndex, pendingText, speak]);

  const upload = useCallback(
    async (blob: Blob, duration: number) => {
      if (!pending) return;
      setPhase("uploading");
      const form = new FormData();
      form.append("audio", new File([blob], "answer", { type: blob.type || "audio/webm" }));
      form.append("turnIndex", String(pending.index));
      form.append("durationSeconds", duration.toFixed(1));
      try {
        const res = await fetch(`/api/speaking/sessions/${state.id}/answer`, { method: "POST", body: form });
        const json = await res.json().catch(() => ({}));
        if (res.status === 409 && json.code === "out_of_sync") {
          const fresh = await fetch(`/api/speaking/sessions/${state.id}`, { cache: "no-store" }).then((r) => r.json());
          setState(fresh);
          setPhase("idle");
          return;
        }
        if (!res.ok) throw new Error(json.error ?? "Upload failed");
        const next = json as SpeakingState;
        setState(next);
        setNotes("");
        setPhase("idle");
        if (next.status !== "in_progress") router.refresh();
      } catch (e) {
        toast.error(`${(e as Error).message}. Please record your answer again.`);
        setPhase("idle");
      }
    },
    [pending, router, state.id],
  );

  const stopRecording = useCallback(() => {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  }, []);

  const startRecording = async () => {
    if (!pending) return;
    window.speechSynthesis?.cancel();
    setMicError(null);
    try {
      if (!stream.current || stream.current.getTracks().every((t) => t.readyState === "ended")) {
        stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      }
    } catch {
      setMicError("We couldn't access your microphone. Allow microphone access in your browser settings and try again.");
      return;
    }
    const mimeType = pickMime();
    const rec = new MediaRecorder(stream.current, { mimeType, audioBitsPerSecond: 48_000 });
    chunks.current = [];
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => {
      stopTimers();
      setLevel(0);
      const duration = (performance.now() - startedAt.current) / 1000;
      const blob = new Blob(chunks.current, { type: rec.mimeType || mimeType || "audio/webm" });
      if (duration < 1 || blob.size === 0) {
        toast.error("That recording was too short. Please try again.");
        setPhase("idle");
        return;
      }
      void upload(blob, duration);
    };
    recorder.current = rec;
    rec.start(1000);
    startedAt.current = performance.now();
    setSeconds(pending.limitSeconds);
    setPhase("recording");
    timer.current = setInterval(() => {
      const left = pending.limitSeconds - (performance.now() - startedAt.current) / 1000;
      setSeconds(left);
      if (left <= 0) stopRecording();
    }, 250);

    // Simple input level meter so learners can see the mic is working.
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream.current).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const loop = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        setLevel(Math.min(1, peak / 64));
        if (rec.state === "recording") raf.current = requestAnimationFrame(loop);
        else void ctx.close();
      };
      loop();
    } catch {
      /* meter is optional */
    }
  };

  const startPrep = () => {
    window.speechSynthesis?.cancel();
    setPhase("prep");
    const end = performance.now() + PREP_SECONDS * 1000;
    setSeconds(PREP_SECONDS);
    timer.current = setInterval(() => {
      const left = (end - performance.now()) / 1000;
      setSeconds(left);
      if (left <= 0) {
        stopTimers();
        void startRecording();
      }
    }, 250);
  };

  const abandon = async () => {
    if (!window.confirm("Leave this speaking session? Your answers so far won't be evaluated.")) return;
    stopRecording();
    await fetch(`/api/speaking/sessions/${state.id}/abandon`, { method: "POST" });
    router.push("/dashboard/speaking");
  };

  const answered = state.turns.filter((t) => t.role === "candidate");
  const isPart2 = pending?.part === 2;

  if (!pending) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface p-10 text-center">
        <Loader2 className="size-6 animate-spin text-primary" />
        <p className="font-medium">Finishing your session…</p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <div className="rounded-xl border border-border bg-surface p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge>Part {pending.part}</Badge>
              <span className="text-sm text-muted-foreground">Question {answered.length + 1}</span>
            </div>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="ghost" onClick={() => setSpeak((s) => !s)} aria-pressed={speak}>
                {speak ? <Volume2 /> : <VolumeX />} {speak ? "Voice on" : "Voice off"}
              </Button>
              <Button size="sm" variant="ghost" onClick={abandon}><X /> Leave</Button>
            </div>
          </div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Examiner</p>
          <p className={cn("mt-1 whitespace-pre-line leading-relaxed", isPart2 ? "text-base" : "text-lg font-medium")}>{pending.text}</p>

          {phase === "prep" && (
            <div className="mt-5 space-y-2">
              <p className="text-sm font-medium">Preparation: {clock(seconds)}. Make notes if you like; you&apos;ll start speaking automatically.</p>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} placeholder="Your notes (not saved or assessed)" aria-label="Preparation notes" />
            </div>
          )}
          {phase === "recording" && isPart2 && notes && (
            <div className="mt-4 rounded-lg bg-muted p-3 text-sm whitespace-pre-line"><span className="font-medium">Your notes:</span> {notes}</div>
          )}

          <div className="mt-6 flex flex-col items-center gap-3">
            {phase === "idle" && (
              <>
                {isPart2 ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button size="lg" onClick={startPrep}>Start 1-minute preparation</Button>
                    <Button size="lg" variant="secondary" onClick={startRecording}><Mic /> Skip prep and speak</Button>
                  </div>
                ) : (
                  <Button size="lg" onClick={startRecording}><Mic /> Start answering</Button>
                )}
                <p className="text-xs text-muted-foreground">
                  {isPart2 ? "Speak for 1–2 minutes. Recording stops automatically at 2 minutes." : `Answer naturally. Recording stops automatically after ${pending.limitSeconds} seconds.`}
                </p>
              </>
            )}
            {phase === "prep" && <Button variant="secondary" onClick={() => { stopTimers(); void startRecording(); }}><Mic /> I&apos;m ready, start speaking</Button>}
            {phase === "recording" && (
              <>
                <div className="flex items-center gap-3">
                  <span className="relative flex size-3"><span className="absolute inline-flex size-full animate-ping rounded-full bg-danger opacity-60" /><span className="relative inline-flex size-3 rounded-full bg-danger" /></span>
                  <span className="font-mono text-lg tabular-nums">{clock(seconds)}</span>
                </div>
                <div className="h-2 w-48 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className="h-full rounded-full bg-success transition-[width] duration-75" style={{ width: `${Math.round(level * 100)}%` }} />
                </div>
                <Button size="lg" variant="danger" onClick={stopRecording}><Square /> Finish answer</Button>
              </>
            )}
            {phase === "uploading" && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-4 animate-spin" /> {aiConfigured ? "Saving and transcribing your answer…" : "Saving your answer…"}
              </p>
            )}
            {micError && (
              <p className="flex items-center gap-2 text-sm text-danger" role="alert"><MicOff className="size-4" /> {micError}</p>
            )}
          </div>
        </div>
        {!aiConfigured && (
          <p className="rounded-lg border border-border bg-surface p-3 text-xs text-muted-foreground">
            AI transcription and feedback aren&apos;t configured on this server. Your recordings are saved so you can listen back, but no band estimate will be produced.
          </p>
        )}
      </div>

      <aside className="space-y-3">
        <h2 className="text-sm font-semibold">Conversation so far</h2>
        {state.turns.length <= 1 ? (
          <p className="text-sm text-muted-foreground">Your answers will appear here as you go.</p>
        ) : (
          <ol className="max-h-[60dvh] space-y-3 overflow-y-auto pr-1 text-sm scrollbar-thin">
            {state.turns.slice(0, -1).map((t, i) => (
              <li key={i} className={cn("rounded-lg p-3", t.role === "examiner" ? "bg-muted" : "border border-border bg-surface")}>
                <p className="mb-0.5 text-xs font-medium text-muted-foreground">{t.role === "examiner" ? `Examiner · Part ${t.part}` : "You"}</p>
                <p className="whitespace-pre-line">{t.text}</p>
              </li>
            ))}
          </ol>
        )}
      </aside>
    </div>
  );
}
