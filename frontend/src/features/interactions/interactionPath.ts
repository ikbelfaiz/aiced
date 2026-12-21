// Keep the original visit URLs, including bookmarks from Agenda and history.
export function interactionPath(party: string, kind: string, interaction?: string) {
  const params = new URLSearchParams({ onglet: "interactions" });
  if (interaction) params.set(kind === "visit" ? "visite" : "interaction", interaction);
  return `/clients/${encodeURIComponent(party)}?${params}`;
}
