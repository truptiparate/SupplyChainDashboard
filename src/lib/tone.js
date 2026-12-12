/* Rating tone: a heuristic that reads free-text ratings ("Low", "Very High", "Reduced"…) as
   good / bad / warn / neutral, and the token colours for each. Not metric-aware ("High" is good
   for Quality but bad for Cost), so always show the text next to the colour.
   Used by the case page (App.jsx) and the Chain Reaction cards (GameView.jsx). */
export function ratingTone(raw) {
  if (raw == null) return null;
  const v = String(raw).toLowerCase();
  if (v.includes("n/a") || v === "neutral" || v === "medium" || v.includes("med")) return "neutral";
  if (v.includes("very high") || v.includes("very poor") || v.includes("collapsed") || v.includes("very low")) return "bad";
  if (v.includes("high") && !v.includes("quality")) return "warn";
  if (v.includes("low") || v.includes("reduced") || v.includes("improved") || v.includes("protected") || v.includes("fast") || v.includes("structurally")) return "good";
  if (v.includes("slow") || v.includes("long") || v.includes("poor")) return "bad";
  return null;
}
export function toneColor(tone) {
  switch (tone) {
    case "good": return { fg: "var(--improvement-ink)", bg: "var(--improvement-tint)" };
    case "bad": return { fg: "var(--disruption-ink)", bg: "var(--disruption-tint)" };
    case "warn": return { fg: "var(--strain-ink)", bg: "var(--strain-tint)" };
    default: return { fg: "var(--muted)", bg: "var(--surface-3)" };
  }
}

/* Metric-aware tone for metrics where lower is better (Cost, Risk, Lead time, CO2): "Very Low"
   risk is good, "High" cost is bad. Other metrics fall back to ratingTone. Used by the game's
   option chips, where a wrong colour would mislead the player's reasoning. */
const LOWER_IS_BETTER = /^(cost|risk|lead\s*time|co2)/i;
export function metricTone(metric, raw) {
  if (raw == null || raw === "") return null;
  if (!LOWER_IS_BETTER.test(metric)) return ratingTone(raw);
  const v = String(raw).toLowerCase();
  if (/n\/a|neutral|^medium|^med\b|moderate/.test(v)) return "neutral";
  if (/very high|maxim|catastroph|extreme|collaps|deepen|delay|slow|long|weeks|months|realised/.test(v)) return "bad";
  if (/very low|^low|reduced|minimal|fast|immediate|hours|improved|shorter|protected|structurally/.test(v)) return "good";
  if (/high/.test(v)) return "warn";
  return null;
}
