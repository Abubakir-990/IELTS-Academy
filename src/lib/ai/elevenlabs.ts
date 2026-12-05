import "server-only";
import { serverEnv, isVoiceConfigured } from "@/lib/server-env";
import { logUsage } from "@/lib/ai/gemini";
import type { AtlasPersona } from "@/config/atlas-personas";

export class VoiceUnavailableError extends Error {}

/**
 * Text-to-speech with ElevenLabs. Returns MP3 bytes (base64). The API key
 * stays on the server; the browser only ever receives audio.
 */
export async function synthesizeSpeech(params: { userId: string; text: string; voice: AtlasPersona["voice"] }): Promise<{ base64: string; mimeType: "audio/mpeg" }> {
  if (!isVoiceConfigured()) throw new VoiceUnavailableError("Voice replies are not configured on this server.");
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  const model = serverEnv.elevenLabsModel;
  try {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(params.voice.id)}?output_format=mp3_44100_64`, {
      method: "POST",
      headers: { "xi-api-key": serverEnv.elevenLabsApiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text: params.text,
        model_id: model,
        voice_settings: { stability: params.voice.stability, similarity_boost: params.voice.similarity, speed: params.voice.speed },
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      throw new Error(`ElevenLabs ${res.status}: ${detail}`);
    }
    const bytes = Buffer.from(await res.arrayBuffer());
    await logUsage({ userId: params.userId, provider: "elevenlabs", feature: "atlas_tts", model, status: "success", totalTokens: params.text.length, latencyMs: Date.now() - started, attempts: 1 });
    return { base64: bytes.toString("base64"), mimeType: "audio/mpeg" };
  } catch (err) {
    const message = controller.signal.aborted ? "ElevenLabs timeout" : err instanceof Error ? err.message : String(err);
    await logUsage({ userId: params.userId, provider: "elevenlabs", feature: "atlas_tts", model, status: "error", totalTokens: params.text.length, latencyMs: Date.now() - started, attempts: 1, error: message });
    throw new VoiceUnavailableError("Atlas's voice is unavailable right now, so this reply is text only.");
  } finally {
    clearTimeout(timer);
  }
}
