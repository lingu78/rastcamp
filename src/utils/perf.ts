/**
 * Start-up timing markers (spec §7: cold start to interactive map < 3 s). Written to the
 * device log only (Xcode console) – nothing leaves the phone.
 */
const marked = new Set<string>();

// Time since this module was first evaluated (≈ JS bundle start).
const jsStart = globalThis.performance?.now?.();

export function markPerf(label: string): void {
  if (process.env.NODE_ENV === 'test' || marked.has(label)) return;
  marked.add(label);
  const now = globalThis.performance?.now?.();
  if (typeof now === 'number' && typeof jsStart === 'number') {
    console.log(`[perf] ${label} +${Math.round(now - jsStart)} ms after JS start`);
  }
}
