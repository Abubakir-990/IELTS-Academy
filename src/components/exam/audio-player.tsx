"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/utils/format";

/**
 * Exam mode: the recording can be started once and cannot be paused or
 * replayed (like the real test). Practice mode: full controls.
 */
export function AudioPlayer({ src, mode, storageKey }: { src: string; mode: "exam" | "practice"; storageKey: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [played, setPlayed] = useState(() => (typeof window !== "undefined" ? localStorage.getItem(storageKey) === "played" : false));
  const exam = mode === "exam";

  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    a.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const onTime = () => setTime(a.currentTime);
    const onMeta = () => setDuration(a.duration || 0);
    const onEnd = () => setPlaying(false);
    const onErr = () => setError("The audio could not be loaded. Check your connection and refresh.");
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("ended", onEnd);
    a.addEventListener("error", onErr);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("ended", onEnd);
      a.removeEventListener("error", onErr);
    };
  }, []);

  const play = async () => {
    const a = ref.current;
    if (!a) return;
    try {
      await a.play();
      setPlaying(true);
      if (exam) {
        localStorage.setItem(storageKey, "played");
        setPlayed(true);
      }
    } catch {
      setError("Playback was blocked by the browser. Press play again.");
    }
  };

  const pct = duration ? (time / duration) * 100 : 0;
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <audio ref={ref} src={src} preload="metadata" controlsList="nodownload noplaybackrate" onContextMenu={(e) => e.preventDefault()} />
      <div className="flex items-center gap-3">
        {exam ? (
          <Button onClick={play} disabled={playing || played} size="sm" aria-label="Play recording">
            <Play /> {played ? (playing ? "Playing…" : "Played") : "Play recording"}
          </Button>
        ) : (
          <>
            <Button size="icon-sm" onClick={() => (playing ? (ref.current?.pause(), setPlaying(false)) : play())} aria-label={playing ? "Pause" : "Play"}>
              {playing ? <Pause /> : <Play />}
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Back 10 seconds"
              onClick={() => ref.current && (ref.current.currentTime = Math.max(0, ref.current.currentTime - 10))}
            >
              <RotateCcw />
            </Button>
          </>
        )}
        <div className="flex-1">
          {exam ? (
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Recording progress">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
            </div>
          ) : (
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.5}
              value={time}
              onChange={(e) => ref.current && (ref.current.currentTime = Number(e.target.value))}
              className="w-full accent-[var(--primary)]"
              aria-label="Seek"
            />
          )}
        </div>
        <span className="w-24 text-right font-mono text-xs tabular-nums text-muted-foreground">
          {formatDuration(time)} / {formatDuration(duration)}
        </span>
        <div className="hidden items-center gap-1.5 sm:flex">
          <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"} className="text-muted-foreground">
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
          <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="w-20 accent-[var(--primary)]" aria-label="Volume" />
        </div>
      </div>
      {exam && <p className="mt-2 text-xs text-muted-foreground">Exam mode: you will hear the recording once. You cannot pause or replay it.</p>}
      {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}
