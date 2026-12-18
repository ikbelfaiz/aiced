import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import {
  ArrowLeft, Bot, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined,
  ChevronDown, ChevronRight, Database, LayoutDashboard, Lightbulb, Users,
  UserRoundCheck, type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../features/auth/AuthProvider";
import { useDesignPreview } from "../../features/useDesignPreview";
import "./navigation.css";

type Entry = { label: string; path?: string; allowed?: boolean };
type Section = Entry & { icon: LucideIcon; items?: Entry[]; expanded?: boolean };

function useSections(): Section[] {
  const { can } = useAuth();
  const clients = can("clients.view");
  const prospects = clients && can("prospects.view");
  const interactions = clients && can("interactions.view");
  const campaigns = can("opportunities.view");
  const commercial = campaigns || interactions || prospects;
  const sections: Section[] = [
    { label: "Tableau de bord", icon: LayoutDashboard, expanded: true, items: [
      { label: "Vue collaborateur", path: "/tableau-de-bord" },
      { label: "Vue direction", allowed: can("reports.view_global") },
      { label: "Revenus", allowed: can("clients.view_financial") },
    ] },
    { label: "Clientèle AMEN INVEST", icon: Users, allowed: clients, expanded: true, items: [
      { label: "Panorama Clients", path: "/clients" },
      { label: "Segmentation clients", path: "/clients#segmentation" },
      { label: "Module LAB/FT" },
      { label: "Réclamations clients" },
    ] },
    { label: "Activité commerciale", icon: BriefcaseBusiness, allowed: commercial, expanded: true, items: [
      { label: "Synthèse commerciale", path: "/activite-commerciale" },
      { label: "Interactions", path: "/interactions", allowed: interactions },
      { label: "Prospects", path: "/prospects", allowed: prospects },
      { label: "Pipeline des opportunités", path: "/opportunites", allowed: campaigns && clients },
      { label: "Relances prospects", path: "/prospects/relances", allowed: prospects },
      { label: "Actions" },
      { label: "Campagnes", path: "/campagnes", allowed: campaigns },
    ] },
    { label: "Agenda", icon: CalendarDays, path: "/agenda", allowed: interactions },
    { label: "Pilotage managérial", icon: ChartNoAxesCombined, allowed: clients, items: [
      { label: "Pilotage CRM", path: "/pilotage-crm" },
      { label: "KPI direction DED", allowed: can("reports.view_global") },
      { label: "KPI collaborateurs" },
    ] },
    { label: "Assistant IA", icon: Bot },
    { label: "Gestion des données", icon: Database, path: "/gestion-donnees",
      allowed: can("imports.view") && can("clients.view_financial") },
    { label: "Intelligence commerciale", icon: Lightbulb, allowed: clients, items: [
      { label: "Fidélisation" }, { label: "Documents intelligents" }, { label: "Recommandations" },
    ] },
    { label: "Demandes de compte", icon: UserRoundCheck, path: "/administration/comptes", allowed: can("users.manage") },
  ];
  return sections.filter(s => s.allowed !== false).map(s => ({
    ...s, items: s.items?.filter(item => item.allowed !== false),
  }));
}

function useCurrentPath() {
  const { pathname, hash } = useLocation();
  if (pathname.startsWith("/clients/")) return "/clients";
  return pathname === "/clients" && hash === "#segmentation" ? pathname + hash : pathname;
}

function MenuEntry({ entry, icon: Icon }: { entry: Entry; icon?: LucideIcon }) {
  const preview = useDesignPreview();
  const current = useCurrentPath();
  const { path, label } = entry;
  const content = <>{Icon && <Icon size={17} />}<span>{label}</span></>;
  if (!path) return <span className="nav-item nav-pending">{content}<small>À venir</small></span>;
  const [pathname, hash] = path.split("#");
  const search = preview && ["/clients", "/tableau-de-bord"].includes(pathname) ? "?apercu=maquette" : "";
  const active = current === path;
  return <Link className={active ? "nav-item nav-active" : "nav-item"} aria-current={active ? "page" : undefined}
    to={{ pathname, search, hash }}>{content}</Link>;
}

function MenuGroup({ section }: { section: Section }) {
  const current = useCurrentPath();
  const active = section.items?.some(item => item.path === current);
  const [open, setOpen] = useState(Boolean(active || section.expanded));
  useEffect(() => { if (active) setOpen(true); }, [current, active]);
  if (!section.items) return <MenuEntry entry={section} icon={section.icon} />;
  return <div className="menu-group">
    <button className="nav-item menu-heading" aria-expanded={open} onClick={() => setOpen(!open)}>
      <section.icon size={17} /><span>{section.label}</span><ChevronDown size={14} />
    </button>
    <div hidden={!open} className="menu-children">
      {section.items.map(item => <MenuEntry key={item.label} entry={item} />)}
    </div>
  </div>;
}

export function MainNavigation() {
  const sections = useSections();
  return <nav className="main-navigation" aria-label="Modules">
    {sections.map(section => <MenuGroup key={section.label} section={section} />)}
  </nav>;
}

// Keep only in-app history keys and paths. The router restores the original
// query string without copying client searches into persistent storage.
function useReturnSteps() {
  const location = useLocation();
  const action = useNavigationType();
  const [trail, setTrail] = useState([{ key: location.key, path: location.pathname }]);
  if (trail[trail.length - 1].key !== location.key) {
    const entry = { key: location.key, path: location.pathname };
    const index = trail.findIndex(item => item.key === location.key);
    if (action === "POP") setTrail(index < 0 ? [entry] : trail.slice(0, index + 1));
    else {
      const previous = action === "REPLACE" ? trail.slice(0, -1) : trail;
      setTrail([...previous.slice(-99), entry]);
    }
  }
  let i = trail.length - 1;
  while (i >= 0 && trail[i].path === location.pathname) i--;
  return i < 0 ? 0 : trail.length - 1 - i;
}

const pipelinePaths = ["/prospects", "/opportunites", "/prospects/relances"];

export function PageNavigation() {
  const sections = useSections();
  const current = useCurrentPath();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const steps = useReturnSteps();
  const detail = pathname.startsWith("/clients/");
  const section = sections.find(s => s.path === current || s.items?.some(item => item.path === current));
  const page = section?.items?.find(item => item.path === current);
  const tabs = section?.items?.filter((item): item is Entry & { path: string } => !!item.path && pipelinePaths.includes(item.path)) ?? [];
  if (pathname === "/tableau-de-bord") return null;
  return <>
    <nav className="page-trail" aria-label="Fil d’Ariane">
      <button onClick={() => steps ? navigate(-steps) : navigate(detail && section ? "/clients" : "/tableau-de-bord")}>
        <ArrowLeft size={15} />Retour
      </button>
      <Link to="/tableau-de-bord">Accueil</Link>
      {section && <><ChevronRight size={13} /><span>{section.label}</span></>}
      {page && <><ChevronRight size={13} />{detail ? <Link to="/clients">Panorama</Link> : <span>{page.label}</span>}</>}
      {detail && <><ChevronRight size={13} /><span>Fiche</span></>}
    </nav>
    {pipelinePaths.includes(current) && tabs.length > 1 &&
      <nav className="commercial-tabs" aria-label="Suivi commercial">
        {tabs.map(tab => <NavLink end key={tab.path} to={tab.path}>{tab.label}</NavLink>)}
      </nav>}
  </>;
}
