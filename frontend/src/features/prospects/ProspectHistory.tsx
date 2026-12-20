import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Dialog, StatePanel } from "../../components/ui";
import { request } from "../../lib/api";
import type { components } from "../../lib/api-schema";
import { useAuth } from "../auth/AuthProvider";
import { statusLabels } from "./statuses";

export function ProspectHistory({ prospect, close }: {
  prospect: { id: string; display_name: string };
  close: () => void;
}) {
  const auth = useAuth();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["prospect-history", auth.identity?.session.id, prospect.id, page],
    queryFn: ({ signal }) => request<components["schemas"]["RevisionPage"]>(
      `/api/prospects/${prospect.id}/history/?page=${page}`, { signal },
    ),
    retry: false, gcTime: 0,
  });
  return (
    <Dialog title={`Historique · ${prospect.display_name}`} onClose={close}>
      {query.isPending ? <StatePanel kind="loading" title="Chargement de l’historique…" />
        : query.isError ? <StatePanel kind="error" title="Historique indisponible" retry={() => void query.refetch()} />
        : <>
          {!query.data.count && <p>Aucune révision enregistrée pour ce prospect.</p>}
          {query.data.results.map(row => (
            <article key={row.version} className="card p-4 mb-3 break-words">
              <small>Version {row.version} · {new Date(row.recorded_at).toLocaleString("fr-FR", { timeZone: "Africa/Tunis" })}</small>
              <h3>{row.previous_status && statusLabels[row.previous_status] + " → "}{statusLabels[row.status]}</h3>
              {row.source && <p>Source · {row.source}</p>}
              {row.assessment && <>
                <p>Contact établi · {row.assessment.contact_established ? "Oui" : "Non"}</p>
                <p>Besoin ou produit · {row.assessment.need}</p>
                <p>Capacité estimée · {row.assessment.capacity}</p>
                <p>Pouvoir de décision · {row.assessment.authority}</p>
                {row.assessment.notes && <p>Observations · {row.assessment.notes}</p>}
              </>}
              {row.next_action && <p>Prochaine action · {row.next_action}
                {row.next_action_date && " · " + row.next_action_date.split("-").reverse().join("/")}</p>}
            </article>
          ))}
          <div className="editor-actions">
            <Button disabled={!query.data.previous} onClick={() => setPage(page - 1)}>Précédent</Button>
            <Button disabled={!query.data.next} onClick={() => setPage(page + 1)}>Suivant</Button>
          </div>
        </>}
    </Dialog>
  );
}
