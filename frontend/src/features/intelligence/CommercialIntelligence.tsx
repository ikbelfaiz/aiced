import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useCommercialRoutes } from "../../components/layout/Navigation";
import { Badge } from "../../components/ui";
import { useAuth } from "../auth/AuthProvider";
import type { intelligencePages } from "./pages";

export function CommercialIntelligence({ page }: { page: typeof intelligencePages[number] }) {
  const { can } = useAuth();
  const routes = useCommercialRoutes();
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
      <Badge>À venir</Badge>
    </div>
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
