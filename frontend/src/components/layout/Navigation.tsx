import { createContext, useContext, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import {
  ArrowLeft, Bot, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined,
  ChevronDown, ChevronRight, Database, LayoutDashboard, Lightbulb, Users,
  UserRoundCheck, type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../features/auth/AuthProvider";
import { useDesignPreview } from "../../features/useDesignPreview";
import { intelligencePages } from "../../features/intelligence/pages";
import "./navigation.css";

type Tab = { label: string; path: string; search?: string };
type Entry = { label: string; path?: string; search?: string; allowed?: boolean; tabs?: Tab[] };
type Section = Entry & { icon: LucideIcon; items?: Entry[]; expanded?: boolean };

type SavedViews = {
  last?: string;
  filters: Record<string, string>;
  followups: Record<string, string>;
  client?: { path: string; search: string };
};

// The client permission gate has its own router outlet. Share across both route levels.
export const CommercialViews = createContext<SavedViews>({ filters: {}, followups: {} });

// Destinations are fixed. Only reuse the applied query within this mounted session.
export function useCommercialRoutes() {
  const saved = useContext(CommercialViews);
  return {
    prospects: "/prospects" + (saved.filters["/prospects"] ?? ""),
    pipeline: "/opportunites" + (saved.filters["/opportunites"] ?? ""),
    interactions: "/interactions" + (saved.filters["/interactions"] ?? ""),
    followups: (source: string) => "/prospects/relances" +
      (saved.followups[source] ?? (source ? "?suivi=" + source : "")),
    client: (id: string) => {
      const path = "/clients/" + encodeURIComponent(id);
      return path + (saved.client?.path === path ? saved.client.search : "");
    },
  };
}

export function useSections() {
  const { can } = useAuth();
  const clients = can("clients.view");
  const prospects = clients && can("prospects.view");
  const interactions = clients && can("interactions.view");
  const campaigns = can("opportunities.view");
  const commercial = campaigns || interactions || prospects;
  const tabs: Tab[] = [];
  if (prospects) tabs.push({ label: "Prospects", path: "/prospects" });
  if (clients && campaigns) tabs.push({ label: "Pipeline des opportunités", path: "/opportunites" });
  if (prospects) tabs.push({ label: "Relances prospects", path: "/prospects/relances" });
  // AppShell is scoped to the session. Keep applied filters out of persistent storage.
  const { pathname, search } = useLocation();
  const [saved, setSaved] = useState<SavedViews>({ filters: {}, followups: {} });
  const current = tabs.find(tab => tab.path === pathname);
  const inWorkspace = Boolean(current);
  useEffect(() => {
    if (pathname.startsWith("/clients/")) {
      setSaved(previous => ({ ...previous, client: { path: pathname, search } }));
    } else if (inWorkspace || pathname === "/interactions" || pathname === "/prospects/relances") {
      const source = new URLSearchParams(search).get("suivi") ?? "";
      const rememberSource = pathname === "/prospects/relances" &&
        ["", "prospects", "opportunites", "renouvellements"].includes(source);
      setSaved(previous => ({
        ...previous, last: inWorkspace ? pathname : previous.last,
        filters: { ...previous.filters, [pathname]: search },
        followups: rememberSource ? { ...previous.followups, [source]: search } : previous.followups,
      }));
    }
  }, [inWorkspace, pathname, search]);
  for (const tab of tabs) tab.search = tab === current ? search : saved.filters[tab.path];
  const target = current ?? tabs.find(tab => tab.path === saved.last) ?? tabs[0];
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
      { label: "Gestion des réclamations, demandes et propositions", path: "/reclamations", allowed: interactions },
    ] },
    { label: "Activité commerciale", icon: BriefcaseBusiness, allowed: commercial, expanded: true, items: [
      { label: "Synthèse commerciale", path: "/activite-commerciale" },
      { label: "Interactions clients", path: "/interactions", allowed: interactions },
      {
        label: tabs.length === 3 ? "Prospects, Pipeline et Relance" :
          prospects ? "Prospects et relances" : "Pipeline des opportunités",
        path: target?.path, search: target?.search, allowed: tabs.length > 0, tabs,
      },
      { label: "Actions", path: "/actions", allowed: campaigns },
      { label: "Campagnes", path: "/campagnes", allowed: campaigns },
    ] },
    { label: "Agenda", icon: CalendarDays, path: "/agenda", allowed: interactions },
    { label: "Pilotage managérial", icon: ChartNoAxesCombined, allowed: clients, items: [
      { label: "Pilotage CRM", path: "/pilotage-crm" },
      { label: "KPI direction DED", allowed: can("reports.view_global") },
      { label: "KPI collaborateurs" },
    ] },
    { label: "Assistant IA", icon: Bot, ...(import.meta.env.DEV && { path: "/assistant-ia", allowed: clients }) },
    { label: "Gestion des données", icon: Database, path: "/gestion-donnees",
      allowed: can("imports.view") && can("clients.view_financial") },
    { label: "Intelligence commerciale", icon: Lightbulb, allowed: clients,
      items: intelligencePages.map(({ label, path }) => ({ label, path })) },
    { label: "Demandes de compte", icon: UserRoundCheck, path: "/administration/comptes", allowed: can("users.manage") },
  ];
  const visible = sections.filter(s => s.allowed !== false).map(s => ({
    ...s, items: s.items?.filter(item => item.allowed !== false),
  }));
  return { sections: visible, saved };
}

function useCurrentPath() {
  const { pathname, hash } = useLocation();
  if (pathname.startsWith("/clients/")) return "/clients";
  return pathname === "/clients" && hash === "#segmentation" ? pathname + hash : pathname;
}

function matches(entry: Entry, current: string) {
  return entry.path === current || entry.tabs?.some(tab => tab.path === current);
}

function MenuEntry({ entry, icon: Icon }: { entry: Entry; icon?: LucideIcon }) {
  const preview = useDesignPreview();
  const current = useCurrentPath();
  const { path, label } = entry;
  const content = <>{Icon && <Icon size={17} />}<span>{label}</span></>;
  if (!path) return <span className="nav-item nav-pending">{content}<small>À venir</small></span>;
  const [pathname, hash] = path.split("#");
  const search = preview && ["/clients", "/tableau-de-bord"].includes(pathname) ? "?apercu=maquette" : "";
  const active = matches(entry, current);
  return <Link className={active ? "nav-item nav-active" : "nav-item"} aria-current={active ? "page" : undefined}
    to={{ pathname, search: entry.search ?? search, hash }}>{content}</Link>;
}

function MenuGroup({ section }: { section: Section }) {
  const current = useCurrentPath();
  const active = section.items?.some(item => matches(item, current));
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

export function MainNavigation({ sections }: { sections: Section[] }) {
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

export function PageNavigation({ sections }: { sections: Section[] }) {
  const current = useCurrentPath();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const steps = useReturnSteps();
  const detail = pathname.startsWith("/clients/");
  const section = sections.find(s => s.path === current || s.items?.some(item => matches(item, current)));
  const page = section?.items?.find(item => matches(item, current));
  const tabs = page?.tabs ?? [];
  const tab = tabs.find(item => item.path === current);
  if (pathname === "/tableau-de-bord") return null;
  return <>
    <nav className="page-trail" aria-label="Fil d’Ariane">
      <button onClick={() => steps ? navigate(-steps) : navigate(detail && section ? "/clients" : "/tableau-de-bord")}>
        <ArrowLeft size={15} />Retour
      </button>
      <Link to="/tableau-de-bord">Accueil</Link>
      {section && <><ChevronRight size={13} /><span>{section.label}</span></>}
      {page && <><ChevronRight size={13} />{detail ? <Link to="/clients">Panorama</Link> : <span>{tab?.label ?? page.label}</span>}</>}
      {detail && <><ChevronRight size={13} /><span>Fiche</span></>}
    </nav>
    {tabs.length > 1 &&
      <nav className="commercial-tabs" aria-label="Suivi commercial">
        {tabs.map(item => <NavLink end key={item.path}
          to={{ pathname: item.path, search: item.search }}>
          {item.label}
        </NavLink>)}
      </nav>}
  </>;
}
