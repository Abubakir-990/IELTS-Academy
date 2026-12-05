#!/usr/bin/env node
/**
 * Generates listening audio for the seed tests from their original scripts.
 *
 * Windows only: uses the built-in System.Speech synthesiser via PowerShell,
 * then encodes MP3 (64 kbps mono) with a pure-JS encoder. Speakers are told
 * apart by pitch and rate, because a default Windows install ships with a
 * single English voice. The output is synthetic speech for practice. Admins can
 * replace any file with a human recording from the admin panel.
 *
 *   node scripts/build-audio.mjs           # build missing files
 *   node scripts/build-audio.mjs --force   # rebuild everything
 *
 * Writes public/audio/seed/<slug>-part<n>.mp3 and supabase/seed/audio-manifest.json.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import lamejs from "@breezystack/lamejs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "public", "audio", "seed");
const MANIFEST = join(ROOT, "supabase", "seed", "audio-manifest.json");
const FORCE = process.argv.includes("--force");

if (process.platform !== "win32") {
  console.error("build-audio uses Windows System.Speech. Run it on Windows, or upload recordings via the admin panel.");
  process.exit(1);
}

const tests = [
  (await import("../supabase/seed/content/listening-1.mjs")).default,
  (await import("../supabase/seed/content/listening-2.mjs")).default,
];

// Voice settings per speaker code.
const VOICES = {
  N: { pitch: "medium", rate: "-8%" },
  F: { pitch: "+5%", rate: "-4%" },
  F2: { pitch: "+15%", rate: "0%" },
  M: { pitch: "x-low", rate: "-10%" },
  M2: { pitch: "low", rate: "-6%" },
};

const xmlEscape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function toSsml(script) {
  const body = script
    .map((line) => {
      if ("pause" in line) return `<break time="${Math.round(line.pause * 1000)}ms"/>`;
      const v = VOICES[line.s] ?? VOICES.F;
      return `<prosody pitch="${v.pitch}" rate="${v.rate}">${xmlEscape(line.t)}</prosody><break time="700ms"/>`;
    })
    .join("\n");
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><voice xml:lang="en-US" gender="female">${body}</voice></speak>`;
}

function synthesize(ssmlPath, wavPath) {
  const ps = `
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$v = $s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like 'en-*' } | Select-Object -First 1
if (-not $v) { throw 'No English voice installed' }
$s.SelectVoice($v.VoiceInfo.Name)
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$s.SetOutputToWaveFile('${wavPath.replace(/'/g, "''")}', $fmt)
$s.SpeakSsml([System.IO.File]::ReadAllText('${ssmlPath.replace(/'/g, "''")}'))
$s.SetOutputToNull()
$s.Dispose()
`;
  execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { stdio: "inherit" });
}

function readWav(path) {
  const buf = readFileSync(path);
  // Find the "data" chunk (System.Speech writes a standard RIFF header).
  let offset = 12;
  let sampleRate = 22050;
  while (offset < buf.length - 8) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === "fmt ") sampleRate = buf.readUInt32LE(offset + 12);
    if (id === "data") {
      const start = offset + 8;
      const samples = new Int16Array(buf.buffer.slice(buf.byteOffset + start, buf.byteOffset + start + size - (size % 2)));
      return { samples, sampleRate };
    }
    offset += 8 + size + (size % 2);
  }
  throw new Error(`No data chunk in ${path}`);
}

function encodeMp3({ samples, sampleRate }) {
  const encoder = new lamejs.Mp3Encoder(1, sampleRate, 64);
  const chunks = [];
  const block = 1152;
  for (let i = 0; i < samples.length; i += block) {
    const out = encoder.encodeBuffer(samples.subarray(i, i + block));
    if (out.length) chunks.push(Buffer.from(out));
  }
  const end = encoder.flush();
  if (end.length) chunks.push(Buffer.from(end));
  return Buffer.concat(chunks);
}

mkdirSync(OUT_DIR, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8").replace(/^\uFEFF/, "")) : {};
const tmp = join(tmpdir(), `ielts-audio-${process.pid}`);
mkdirSync(tmp, { recursive: true });

try {
  for (const test of tests) {
    for (const [i, part] of test.parts.entries()) {
      const name = `${test.slug}-part${i + 1}.mp3`;
      const out = join(OUT_DIR, name);
      if (!FORCE && existsSync(out) && manifest[name]) {
        console.log(`skip  ${name}`);
        continue;
      }
      const ssmlPath = join(tmp, `${i}.ssml`);
      const wavPath = join(tmp, `${i}.wav`);
      writeFileSync(ssmlPath, toSsml(part.script), "utf8");
      synthesize(ssmlPath, wavPath);
      const wav = readWav(wavPath);
      const mp3 = encodeMp3(wav);
      writeFileSync(out, mp3);
      const duration = Math.round(wav.samples.length / wav.sampleRate);
      manifest[name] = { duration_seconds: duration, size_bytes: statSync(out).size };
      console.log(`built ${name}  ${Math.floor(duration / 60)}m${String(duration % 60).padStart(2, "0")}s  ${(manifest[name].size_bytes / 1024).toFixed(0)} KB`);
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
console.log(`manifest → ${MANIFEST}`);
