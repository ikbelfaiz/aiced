export const stages: Record<string, string> = {
  identified: "Identifiée",
  qualified: "Qualifiée",
  proposal: "Proposition",
  negotiation: "Négociation",
  pending: "En attente de concrétisation",
  won: "Concrétisée",
  lost: "Perdue",
};

export function stageLabel(stage?: string | null, status?: string) {
  if (stage && stages[stage]) return stages[stage];
  return status === "won" ? "Gagnée (historique)" :
    status === "lost" ? "Perdue (historique)" : "Étape non renseignée";
}

export const calendarDay = (value?: string | null) =>
  value ? value.split("-").reverse().join("/") : "Non renseignée";
