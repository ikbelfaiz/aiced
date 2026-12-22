import { Link } from "react-router-dom";
import { useCommercialRoutes } from "../../components/layout/Navigation";
import { useAuth } from "../auth/AuthProvider";

export function AssistantGuide() {
  const { can } = useAuth();
  const routes = useCommercialRoutes();
  const tasks = [
    ["Comment retrouver une fiche ?", "Panorama Clients", "/clients"],
    can("interactions.view") && ["Où consulter les rapports de visite ?", "Interactions clients", routes.interactions],
    can("opportunities.view") && ["Où suivre une campagne ?", "Campagnes", "/campagnes"],
    can("clients.view_financial") && ["Quels engagements arrivent à échéance ?", "Renouvellements", routes.followups("renouvellements")],
  ] as const;

  return <section aria-label="Guide local">
    <header className="page-heading">
      <div>
        <p className="page-eyebrow">Guide local · Prototype</p>
        <h1>Assistant IA</h1>
        <p className="page-subtitle">Choisissez une question pour ouvrir le bon écran. L’analyse par IA est désactivée.</p>
      </div>
    </header>
    {tasks.map(task => task && <details key={task[2]} className="card workspace-card">
      <summary className="cursor-pointer font-semibold">{task[0]}</summary>
      <Link className="text-link" to={task[2]}>{task[1]}</Link>
    </details>)}
  </section>;
}
