export const intelligencePages = [
  {
    path: "/intelligence-commerciale/fidelisation",
    label: "Fidélisation",
    status: "Le ciblage automatique des clients à fidéliser est indisponible.",
    shortcuts: ["campaigns", "renewals", "interactions", "clients"],
  },
  {
    path: "/intelligence-commerciale/documents",
    label: "Documents intelligents",
    status: "La recherche et l’analyse automatiques de documents sont indisponibles.",
    shortcuts: ["interactions", "clients"],
  },
  {
    path: "/intelligence-commerciale/recommandations",
    label: "Recommandations",
    status: "Les recommandations personnalisées sont indisponibles.",
    shortcuts: ["pipeline", "followups", "agenda", "clients"],
  },
] as const;
