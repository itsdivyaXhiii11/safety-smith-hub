// Local AI-assisted hazard triage.
// Uses keyword/pattern heuristics over the reported title + description to suggest
// a severity, category, and recommended actions. Runs fully client-side - no external API calls.

export type Severity = "low" | "medium" | "high" | "critical";

export interface TriageResult {
  suggestedSeverity: Severity;
  confidence: number; // 0-100
  category: string;
  recommendedActions: string[];
  signals: string[];
}

const CATEGORY_SIGNALS: Record<string, { keywords: string[]; critical?: string[] }> = {
  "Structural / Ground": {
    keywords: ["crack", "collapse", "cave", "unstable", "rockfall", "floor fall", "slope", "broken wall", "falling rock"],
    critical: ["collapse", "cave in", "falling rock", "structural"],
  },
  "Fire / Explosion": {
    keywords: ["fire", "smoke", "explosion", "spark", "flame", "burn", "gas leak", "fume", "odor", "smell"],
    critical: ["explosion", "fire", "gas leak"],
  },
  "Equipment Failure": {
    keywords: ["equipment", "machine", "winch", "conveyor", "drill", "lift", "break", "malfunction", "jammed", "overheating"],
    critical: ["break", "overheating", "malfunction", "jammed"],
  },
  "Ventilation / Air Quality": {
    keywords: ["ventilation", "air", "gas", "co2", "methane", "dust", "fog", "poor air", "breath"],
    critical: ["methane", "co2", "poor air", "suffocat"],
  },
  "Electrical": {
    keywords: ["electric", "cable", "wire", "power", "spark", "shock", "short circuit"],
    critical: ["shock", "short circuit", "exposed wire"],
  },
  "PPE / Slips": {
    keywords: ["slip", "trip", "fall", "ppe", "helmet", "glove", "boot", "goggles", "harness", "wet", "ice", "wet floor"],
  },
  "General Hazard": {
    keywords: ["hazard", "risk", "danger", "unsafe", "leak", "spill", "debris", "blockage"],
  },
};

const SEVERITY_WEIGHTS: Record<Severity, number> = { low: 1, medium: 2, high: 3, critical: 4 };
const SEVERITY_ORDER: Severity[] = ["low", "medium", "high", "critical"];

const ACTIONS: Record<string, string[]> = {
  "Structural / Ground": ["Barricade the area and evacuate workers", "Inspect load-bearing structures", "Notify the site supervisor immediately"],
  "Fire / Explosion": ["Evacuate the area immediately", "Activate fire warden / emergency response", "Verify gas levels before safe re-entry"],
  "Equipment Failure": ["Shut down / lock out the equipment", "Tag out for maintenance", "Verify safe status with the supervisor"],
  "Ventilation / Air Quality": ["Evacuate and ventilate the area", "Verify air quality readings before re-entry", "Notify the safety officer"],
  "Electrical": ["Cut power to the affected circuit", "Inspect wiring before re-energising", "Tag out the circuit"],
  "PPE / Slips": ["Check PPE compliance", "Mark the area and remove hazards", "Re-check the area after cleanup"],
  "General Hazard": ["Assess the area", "Barricade the hazard", "Report and track resolution"],
};

export function triageHazard(title: string, description: string): TriageResult | null {
  const text = `${title} ${description}`.toLowerCase();
  if (text.trim().length < 10) return null;

  const signals: string[] = [];
  let bestCategory = "General Hazard";
  let bestScore = 0;
  let criticalSignalFound = false;

  for (const [category, def] of Object.entries(CATEGORY_SIGNALS)) {
    let score = 0;
    for (const kw of def.keywords) {
      if (text.includes(kw)) {
        score += 1;
        signals.push(`"${kw}" in the report`);
      }
    }
    if (def.critical) {
      for (const kw of def.critical) {
        if (text.includes(kw)) {
          score += 2;
          criticalSignalFound = true;
          signals.push(`severe marker: "${kw}"`);
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = category;
    }
  }

  if (bestScore === 0) {
    return {
      suggestedSeverity: "medium",
      confidence: 40,
      category: bestCategory,
      recommendedActions: ACTIONS[bestCategory],
      signals: ["No strong category markers found - manual review recommended"],
    };
  }

  let severity: Severity;
  if (criticalSignalFound || bestScore >= 4) severity = "critical";
  else if (bestScore >= 3) severity = "high";
  else if (bestScore >= 2) severity = "medium";
  else severity = "low";

  const confidence = Math.min(95, 55 + bestScore * 8);

  return {
    suggestedSeverity: severity,
    confidence,
    category: bestCategory,
    recommendedActions: ACTIONS[bestCategory],
    signals: [...new Set(signals)].slice(0, 6),
  };
}
