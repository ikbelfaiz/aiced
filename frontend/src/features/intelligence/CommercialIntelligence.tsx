import { ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCommercialRoutes } from "../../components/layout/Navigation";
import { Badge } from "../../components/ui";
import { useAuth } from "../auth/AuthProvider";
import type { intelligencePages } from "./pages";

export function CommercialIntelligence({ page }: { page: typeof intelligencePages[number] }) {
  const { can } = useAuth();
  const routes = useCommercialRoutes();
  const navigate = useNavigate();
  const reports = page.path.endsWith("/documents") && can("interactions.view");
  const renewals = page.path.endsWith("/fidelisation") && can("clients.view_financial");
  const overdue = page.path.endsWith("/recommandations") &&
    (can("prospects.view") || can("opportunities.view") || can("interactions.view"));
  // ClientsGate guards all three routes. Each destination retains its own permission checks.
  const shortcuts = {
    clients: {
      label: "Panorama Clients", to: "/clients",
      description: "Rechercher une fiche dans votre périmètre.",
    },
    campaigns: can("opportunities.view") && {
      label: "Campagnes", to: "/campagnes",
      description: "Consulter vos campagnes ou préparer une campagne de fidélisation.",
    },
    renewals: can("clients.view_financial") && {
      label: "Renouvellements", to: routes.followups("renouvellements"),
      description: "Vérifier les échéances des engagements enregistrés.",
    },
    interactions: can("interactions.view") && {
      label: "Interactions clients", to: routes.interactions,
      description: "Retrouver les comptes rendus et les rapports de visite par période.",
    },
    pipeline: can("opportunities.view") && {
      label: "Pipeline des opportunités", to: routes.pipeline,
      description: "Examiner les opportunités et leurs prochaines actions.",
    },
    followups: can("prospects.view") && {
      label: "Suivi des prospects", to: routes.followups("prospects"),
      description: "Consulter les relances et leur historique.",
    },
    agenda: can("interactions.view") && {
      label: "Agenda", to: "/agenda",
      description: "Consulter vos rendez-vous et vos relances.",
    },
  };

  return <>
    <div className="page-heading">
      <div>
        <p className="page-eyebrow">Intelligence commerciale</p>
        <h1>{page.label}</h1>
        <p className="page-subtitle">{page.status}</p>
      </div>
      <Badge>{reports || renewals || overdue ? "Suivi manuel" : "À venir"}</Badge>
    </div>
    {renewals && <section className="card workspace-card mb-4">
      <h2>Engagements à revoir</h2>
      <p className="my-3">Retrouvez les engagements arrivés à échéance ou en retard et vérifiez la prochaine relance.</p>
      <Link className="button button-primary" to="/prospects/relances?suivi=renouvellements&ren_due_only=true">
        Voir les échéances ouvertes
      </Link>
    </section>}
    {reports && <section className="card workspace-card mb-4">
      <h2>Retrouver un rapport de visite</h2>
      <form className="history-filter-fields my-3" onSubmit={event=>{
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const query = new URLSearchParams({kind:"visit"});
        for (const key of ["search","date_from","date_to"]) {
          const value = String(values.get(key) ?? "").trim();
          if (value) query.set(key,value);
        }
        navigate("/interactions?"+query);
      }}>
        <label>Client ou objet<input name="search" maxLength={200}/></label>
        <label>Du<input name="date_from" type="date"/></label>
        <label>Au<input name="date_to" type="date"/></label>
        <button type="submit" className="button button-primary">Rechercher les visites</button>
      </form>
    </section>}
    {overdue && <section className="card workspace-card mb-4">
      <h2>Relances en retard</h2>
      <p className="my-3">Vérifiez les actions déjà réalisées avant de contacter une personne.</p>
      <div className="flex flex-wrap gap-3">
        {can("prospects.view") && <Link className="button button-secondary" to="/prospects/relances?suivi=prospects&task_state=late">Relances des prospects</Link>}
        {can("opportunities.view") && <Link className="button button-secondary" to="/prospects/relances?suivi=opportunites&task_state=late">Relances des opportunités</Link>}
        {can("interactions.view") && <Link className="button button-secondary" to="/reclamations?registre=complaint&alert=overdue">Relances des réclamations</Link>}
      </div>
    </section>}
    <section aria-labelledby="available-tools">
      <h2 id="available-tools">Outils disponibles</h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {page.shortcuts.map(key => {
          const item = shortcuts[key];
          return item && <div key={key} className="card workspace-card min-w-0">
            <Link className="button button-secondary" to={item.to}>
              {item.label}<ArrowRight size={16} aria-hidden="true" />
            </Link>
            <p className="mt-3 muted">{item.description}</p>
          </div>;
        })}
      </div>
    </section>
  </>;
}
