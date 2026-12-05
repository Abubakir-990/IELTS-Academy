/**
 * Raw score → band conversion.
 *
 * These tables are widely used approximations of IELTS conversions. Official
 * conversions vary slightly between test versions, so results produced here
 * are always labelled as ESTIMATES. Individual tests may override the table
 * via `mock_tests.conversion_table`.
 */
export interface ConversionRow {
  /** Minimum raw score (out of 40) for this band. */
  min: number;
  band: number;
}

export const LISTENING_TABLE: ConversionRow[] = [
  { min: 39, band: 9 },
  { min: 37, band: 8.5 },
  { min: 35, band: 8 },
  { min: 32, band: 7.5 },
  { min: 30, band: 7 },
  { min: 26, band: 6.5 },
  { min: 23, band: 6 },
  { min: 18, band: 5.5 },
  { min: 16, band: 5 },
  { min: 13, band: 4.5 },
  { min: 10, band: 4 },
  { min: 8, band: 3.5 },
  { min: 6, band: 3 },
  { min: 4, band: 2.5 },
  { min: 2, band: 2 },
  { min: 1, band: 1 },
  { min: 0, band: 0 },
];

export const ACADEMIC_READING_TABLE: ConversionRow[] = [
  { min: 39, band: 9 },
  { min: 37, band: 8.5 },
  { min: 35, band: 8 },
  { min: 33, band: 7.5 },
  { min: 30, band: 7 },
  { min: 27, band: 6.5 },
  { min: 23, band: 6 },
  { min: 19, band: 5.5 },
  { min: 15, band: 5 },
  { min: 13, band: 4.5 },
  { min: 10, band: 4 },
  { min: 8, band: 3.5 },
  { min: 6, band: 3 },
  { min: 4, band: 2.5 },
  { min: 2, band: 2 },
  { min: 1, band: 1 },
  { min: 0, band: 0 },
];

export const GENERAL_READING_TABLE: ConversionRow[] = [
  { min: 40, band: 9 },
  { min: 39, band: 8.5 },
  { min: 37, band: 8 },
  { min: 36, band: 7.5 },
  { min: 34, band: 7 },
  { min: 32, band: 6.5 },
  { min: 30, band: 6 },
  { min: 27, band: 5.5 },
  { min: 23, band: 5 },
  { min: 19, band: 4.5 },
  { min: 15, band: 4 },
  { min: 12, band: 3.5 },
  { min: 9, band: 3 },
  { min: 6, band: 2.5 },
  { min: 3, band: 2 },
  { min: 1, band: 1 },
  { min: 0, band: 0 },
];

export function defaultTableFor(skill: "listening" | "reading", track: "academic" | "general"): ConversionRow[] {
  if (skill === "listening") return LISTENING_TABLE;
  return track === "general" ? GENERAL_READING_TABLE : ACADEMIC_READING_TABLE;
}

export function isValidConversionTable(value: unknown): value is ConversionRow[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (r) =>
        r && typeof r === "object" && Number.isInteger((r as ConversionRow).min) && typeof (r as ConversionRow).band === "number",
    )
  );
}

/**
 * Convert a raw score to a band. Sections with fewer than 40 questions are
 * scaled proportionally to 40 before lookup (practice sets).
 */
export function rawToBand(raw: number, total: number, table: ConversionRow[]): number {
  if (total <= 0) return 0;
  const clamped = Math.max(0, Math.min(raw, total));
  const scaled = total === 40 ? clamped : Math.round((clamped / total) * 40);
  const sorted = [...table].sort((a, b) => b.min - a.min);
  for (const row of sorted) {
    if (scaled >= row.min) return row.band;
  }
  return 0;
}

/** Round to the nearest half band; .25 and .75 round up (IELTS convention). */
export function roundToHalfBand(value: number): number {
  return Math.round(value * 2 + 1e-9) / 2;
}

/** Overall band = mean of available skill bands, rounded IELTS-style. */
export function overallBand(bands: Array<number | null | undefined>): number | null {
  const valid = bands.filter((b): b is number => typeof b === "number" && !Number.isNaN(b));
  if (valid.length === 0) return null;
  return roundToHalfBand(valid.reduce((a, b) => a + b, 0) / valid.length);
}

/** Clamp any AI- or user-derived band into a valid 0–9 half-band. */
export function normalizeBand(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(9, Math.max(0, roundToHalfBand(value)));
}

export const CEFR_TO_BAND: Record<string, number> = { A1: 3, A2: 4, B1: 5, B2: 6, C1: 7, C2: 8.5 };

export function bandToCefr(band: number): "A1" | "A2" | "B1" | "B2" | "C1" | "C2" {
  if (band >= 8.5) return "C2";
  if (band >= 7) return "C1";
  if (band >= 5.5) return "B2";
  if (band >= 4) return "B1";
  if (band >= 3) return "A2";
  return "A1";
}
