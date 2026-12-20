export const statusLabels: Record<string, string> = {
  new: "Nouveau", contacted: "Contacté", qualified: "Qualifié",
  converted: "Converti", abandoned: "Abandonné", disqualified: "Disqualifié",
  contact: "À contacter", discussion: "En discussion", follow_up: "À relancer", closed: "Clos",
};

export const statuses = Object.entries(statusLabels).map(([value, label]) => ({ value, label }));
