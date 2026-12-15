"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  BookOpen, Boxes, MessageCircle, CalendarDays, ChevronsLeft, ChevronsRight, Church, ExternalLink, HandHeart, Inbox,
  LayoutDashboard, LogOut, MapPinned, Menu, Network, Newspaper, Settings, UserRound, Users, Wallet, X, type LucideIcon,
} from "lucide-react";
import EntityEditor from "@/components/EntityEditor";
import Logo from "@/components/Logo";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useCollection } from "@/lib/hooks";
import type { Activite, Article, Bien, Centre, Demande, Departement, Livre, Localite, Membre, Operation, Ouvrier, Pasteur, WithId } from "@/lib/types";

type Rec = Record<string, unknown> & { id?: string };
interface AdminData {
  demandes: WithId<Demande>[]; membres: WithId<Membre>[]; ouvriers: WithId<Ouvrier>[]; biens: WithId<Bien>[]; finances: WithId<Operation>[];
  pasteurs: WithId<Pasteur>[]; centres: WithId<Centre>[]; livres: WithId<Livre>[]; programme: WithId<Activite>[];
  articles: WithId<Article>[]; departements: WithId<Departement>[]; localites: WithId<Localite>[];
  centreNames: string[]; loading: boolean; pending: number;
  edit: (entity: string, item?: object | null) => void;
}
const Ctx = createContext<AdminData | null>(null);
export const useAdmin = () => useContext(Ctx)!;

type Droit = "secretariat" | "tresorerie" | "tous";
interface Item { href: string; label: string; icon: LucideIcon; droit: Droit }
/** Menu de gestion, par grandes parties. ADMIN voit tout ; SECRETARIAT et TRESORERIE voient leur partie. */
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Pilotage", items: [
    { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard, droit: "tous" },
    { href: "/admin/demandes", label: "Demandes", icon: Inbox, droit: "secretariat" },
    { href: "/admin/whatsapp", label: "Messages WhatsApp", icon: MessageCircle, droit: "secretariat" },
  ] },
  { title: "Registres", items: [
    { href: "/admin/membres", label: "Membres", icon: Users, droit: "secretariat" },
    { href: "/admin/ouvriers", label: "Ouvriers et missionnaires", icon: HandHeart, droit: "secretariat" },
    { href: "/admin/biens", label: "Biens et inventaire", icon: Boxes, droit: "tresorerie" },
    { href: "/admin/finances", label: "Finances", icon: Wallet, droit: "tresorerie" },
  ] },
  { title: "Vie de l'église", items: [
    { href: "/admin/programme", label: "Programme", icon: CalendarDays, droit: "secretariat" },
    { href: "/admin/departements", label: "Départements", icon: Network, droit: "secretariat" },
    { href: "/admin/missions", label: "Œuvre missionnaire", icon: MapPinned, droit: "secretariat" },
  ] },
  { title: "Site public", items: [
    { href: "/admin/publications", label: "Articles et annonces", icon: Newspaper, droit: "secretariat" },
    { href: "/admin/pasteurs", label: "Pasteurs et centres", icon: Church, droit: "secretariat" },
    { href: "/admin/librairie", label: "Librairie", icon: BookOpen, droit: "tresorerie" },
    { href: "/admin/contenu", label: "Site et vision", icon: Settings, droit: "secretariat" },
  ] },
];
const ALL = GROUPS.flatMap((g) => g.items);
const isOn = (path: string, href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

/* ---------------------------------------------------------------- barre latérale */

function Sidebar({ collapsed, mobile, onToggle, onClose, pending }: { collapsed: boolean; mobile: boolean; onToggle: () => void; onClose: () => void; pending: number }) {
  const path = usePathname();
  const { droits } = useAuth();
  const narrow = collapsed && !mobile;
  // Info-bulle de la barre réduite : positionnée en fixe pour ne pas être coupée par la zone de défilement.
  const [tip, setTip] = useState<{ label: string; top: number } | null>(null);
  const show = (label: string) => (e: React.SyntheticEvent<HTMLElement>) => {
    if (!narrow) return;
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ label, top: r.top + r.height / 2 });
  };
  return (<>
    <nav aria-label="Gestion" className="flex h-full flex-col bg-band text-band-ink">
      <div className={`flex h-14 flex-none items-center gap-2.5 border-b border-white/10 ${narrow ? "justify-center px-2" : "px-4"}`}>
        <Link href="/admin" className="flex min-w-0 items-center gap-2.5 text-band-ink no-underline" title="Tableau de bord">
          <Logo size={32} />
          {!narrow && <span className="min-w-0 leading-tight"><span className="block truncate font-display text-[1.05rem]">CMCI Ngaoundéré</span><span className="block text-[0.72rem] text-band-muted">Gestion de l&apos;église</span></span>}
        </Link>
        {mobile && <button onClick={onClose} className="ml-auto grid h-10 w-10 place-items-center rounded-md text-band-muted hover:bg-white/10 hover:text-band-ink" aria-label="Fermer le menu"><X size={20} /></button>}
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden py-3 [scrollbar-width:thin]">
        {GROUPS.map((g) => {
          const items = g.items.filter((i) => i.droit === "tous" || droits[i.droit]);
          if (!items.length) return null;
          return (
            <div key={g.title} className="mb-3">
              {narrow ? <div className="mx-auto my-2 h-px w-8 bg-white/10" aria-hidden /> : <p className="mb-1 px-4 text-[0.72rem] font-semibold text-band-muted">{g.title}</p>}
              <ul className="m-0 grid list-none gap-0.5 p-0 px-2">
                {items.map((it) => {
                  const on = isOn(path, it.href);
                  const count = it.href === "/admin/demandes" ? pending : 0;
                  return (
                    <li key={it.href} className="relative">
                      <Link href={it.href} aria-current={on ? "page" : undefined} aria-label={narrow ? it.label : undefined}
                        onMouseEnter={show(it.label + (count ? ` (${count})` : ""))} onMouseLeave={() => setTip(null)} onFocus={show(it.label + (count ? ` (${count})` : ""))} onBlur={() => setTip(null)}
                        className={`group relative flex min-h-[40px] items-center gap-3 rounded-md text-[0.9rem] no-underline transition-colors duration-150 ${narrow ? "justify-center px-0" : "px-2.5"} ${on ? "bg-band-2 font-semibold text-band-ink" : "text-band-muted hover:bg-white/[0.07] hover:text-band-ink"}`}>
                        {on && <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-sun" />}
                        <it.icon size={18} strokeWidth={1.8} aria-hidden className="flex-none" />
                        {!narrow && <span className="min-w-0 flex-1 truncate">{it.label}</span>}
                        {count > 0 && (narrow
                          ? <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-sun" aria-hidden />
                          : <span className="rounded-full bg-sun px-1.5 text-[0.7rem] font-bold tabular-nums text-band">{count}</span>)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="flex-none border-t border-white/10 p-2">
        <Link href="/" target="_blank" className={`group relative flex min-h-[40px] items-center gap-3 rounded-md text-[0.9rem] text-band-muted no-underline hover:bg-white/[0.07] hover:text-band-ink ${narrow ? "justify-center" : "px-2.5"}`} aria-label={narrow ? "Voir le site public" : undefined}>
          <ExternalLink size={18} strokeWidth={1.8} aria-hidden />{!narrow && <span>Voir le site public</span>}
        </Link>
        {!mobile && (
          <button onClick={onToggle} aria-expanded={!collapsed} title={collapsed ? "Agrandir la barre ( [ )" : "Réduire la barre ( [ )"}
            className={`flex min-h-[40px] w-full items-center gap-3 rounded-md text-[0.9rem] text-band-muted hover:bg-white/[0.07] hover:text-band-ink ${narrow ? "justify-center" : "px-2.5"}`}>
            {collapsed ? <ChevronsRight size={18} aria-hidden /> : <ChevronsLeft size={18} aria-hidden />}
            {!narrow && <span>Réduire la barre</span>}
            {narrow && <span className="sr-only">Agrandir la barre</span>}
          </button>
        )}
      </div>
    </nav>
    {narrow && tip && <span role="tooltip" style={{ top: tip.top }} className="pointer-events-none fixed left-[76px] z-50 -translate-y-1/2 whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-xs font-semibold text-bg">{tip.label}</span>}
  </>);
}

/* ---------------------------------------------------------------- barre du haut */

function UserMenu() {
  const { user, profil, roles, droits, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const name = profil?.nom || user?.displayName || user?.email || "Compte";
  const role = droits.admin ? "Administrateur" : roles.includes("SECRETARIAT") ? "Secrétariat" : roles.includes("TRESORERIE") ? "Trésorerie" : "Gestion";
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [open]);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu"
        className="flex min-h-[40px] items-center gap-2 rounded-md px-2 text-sm hover:bg-surface-2">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-green text-[0.8rem] font-bold text-on-green">{name.trim().charAt(0).toUpperCase()}</span>
        <span className="hidden text-left leading-tight sm:block"><span className="block max-w-[180px] truncate font-semibold">{name}</span><span className="block text-xs text-muted">{role}</span></span>
      </button>
      {open && <>
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
        <div role="menu" className="absolute right-0 top-full z-50 mt-1 grid w-56 gap-0.5 rounded-lg border border-line bg-surface p-1.5 text-sm">
          <p className="truncate px-2.5 py-1.5 text-xs text-muted">{user?.email || name}</p>
          <Link role="menuitem" href="/mon-espace" className="flex items-center gap-2 rounded-md px-2.5 py-2 text-ink no-underline hover:bg-surface-2" onClick={() => setOpen(false)}><UserRound size={16} aria-hidden />Mon espace</Link>
          <Link role="menuitem" href="/" className="flex items-center gap-2 rounded-md px-2.5 py-2 text-ink no-underline hover:bg-surface-2" onClick={() => setOpen(false)}><ExternalLink size={16} aria-hidden />Site public</Link>
          <button role="menuitem" onClick={() => logout()} className="flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-bad hover:bg-bad-soft"><LogOut size={16} aria-hidden />Se déconnecter</button>
        </div>
      </>}
    </div>
  );
}

/* ---------------------------------------------------------------- cadre */

const KEY = "cmci-admin-sidebar";

function Frame({ children, pending }: { children: ReactNode; pending: number }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => {
    try {
      const s = localStorage.getItem(KEY);
      if (s) setCollapsed(s === "1");
      else setCollapsed(window.innerWidth < 1200);
    } catch { /* stockage indisponible */ }
  }, []);
  const toggle = useCallback(() => setCollapsed((c) => { try { localStorage.setItem(KEY, c ? "0" : "1"); } catch { /* */ } return !c; }), []);
  useEffect(() => setDrawer(false), [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "Escape") setDrawer(false);
      if (e.key === "[" && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) toggle();
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [toggle]);
  useEffect(() => {
    if (!drawer) return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [drawer]);

  const current = ALL.find((i) => isOn(path, i.href));
  return (
    <div className="min-h-dvh bg-bg md:flex">
      {/* ordinateur et tablette */}
      <aside className={`sticky top-0 hidden h-dvh flex-none transition-[width] duration-200 ease-out print:hidden md:block ${collapsed ? "w-[68px]" : "w-[256px]"}`}>
        <Sidebar collapsed={collapsed} mobile={false} onToggle={toggle} onClose={() => {}} pending={pending} />
      </aside>
      {/* téléphone : tiroir */}
      {drawer && <div className="fixed inset-0 z-50 md:hidden">
        <div className="absolute inset-0 bg-band/60" onClick={() => setDrawer(false)} aria-hidden />
        <aside className="drawer-in absolute inset-y-0 left-0 w-[min(84vw,300px)]"><Sidebar collapsed={false} mobile onToggle={toggle} onClose={() => setDrawer(false)} pending={pending} /></aside>
      </div>}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 flex-none items-center gap-2 border-b border-line bg-surface px-3 print:hidden sm:px-5">
          <button onClick={() => setDrawer(true)} className="grid h-10 w-10 place-items-center rounded-md text-ink hover:bg-surface-2 md:hidden" aria-label="Ouvrir le menu de gestion" aria-expanded={drawer}><Menu size={20} /></button>
          <nav aria-label="Fil d'Ariane" className="min-w-0 flex-1">
            <ol className="m-0 flex list-none items-center gap-1.5 p-0 text-sm">
              <li className="hidden sm:block"><Link href="/admin" className="text-muted no-underline hover:text-ink">Gestion</Link></li>
              {current && current.href !== "/admin" && <><li aria-hidden className="hidden text-muted sm:block">/</li><li className="truncate font-semibold text-ink">{current.label}</li></>}
              {current?.href === "/admin" && <li className="truncate font-semibold text-ink sm:before:mr-1.5 sm:before:text-muted sm:before:content-['/']">Tableau de bord</li>}
            </ol>
          </nav>
          <UserMenu />
        </header>
        <main id="contenu" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- en-tête de page + onglets */

export interface Tab { id: string; label: string; count?: number }

function useTabState(tabs: Tab[]) {
  const sp = useSearchParams();
  const t = sp.get("onglet");
  return tabs.some((x) => x.id === t) ? t! : tabs[0]?.id;
}

function TabsBar({ tabs }: { tabs: Tab[] }) {
  const path = usePathname();
  const router = useRouter();
  const sp = useSearchParams();
  const cur = useTabState(tabs);
  const go = (id: string) => {
    const q = new URLSearchParams(sp.toString());
    if (id === tabs[0].id) q.delete("onglet"); else q.set("onglet", id);
    router.replace(`${path}${q.size ? `?${q}` : ""}`, { scroll: false });
  };
  const key = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1;
    if (n < 0 || n >= tabs.length) return;
    e.preventDefault(); go(tabs[n].id);
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="tablist" aria-label="Sections" className="-mx-4 flex overflow-x-auto border-b border-line px-4 [scrollbar-width:none] print:hidden sm:mx-0 sm:px-0">
      {tabs.map((t, i) => {
        const on = t.id === cur;
        return (
          <button key={t.id} role="tab" aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => go(t.id)} onKeyDown={(e) => key(e, i)}
            className={`relative -mb-px flex min-h-[44px] flex-none items-center gap-2 whitespace-nowrap border-b-2 px-3.5 text-[0.9rem] transition-colors ${on ? "border-green font-semibold text-ink" : "border-transparent text-muted hover:border-line hover:text-ink"}`}>
            {t.label}
            {t.count !== undefined && <span className={`rounded-full px-1.5 text-[0.72rem] font-semibold tabular-nums ${on ? "bg-gold-soft text-green" : "bg-surface-2 text-muted"}`}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Cadre commun des pages de gestion : titre, description, actions, onglets (dans l'adresse : ?onglet=). */
export function AdminPage({ title, description, actions, tabs, children }: { title: string; description?: ReactNode; actions?: ReactNode; tabs?: Tab[]; children: ReactNode | ((tab: string) => ReactNode) }) {
  return (
    <Suspense fallback={<Spinner />}>
      <AdminPageInner title={title} description={description} actions={actions} tabs={tabs}>{children}</AdminPageInner>
    </Suspense>
  );
}
function AdminPageInner({ title, description, actions, tabs, children }: { title: string; description?: ReactNode; actions?: ReactNode; tabs?: Tab[]; children: ReactNode | ((tab: string) => ReactNode) }) {
  const cur = useTabState(tabs || []);
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[1.6rem] leading-tight sm:text-[1.9rem]">{title}</h1>
          {description && <p className="mt-1 max-w-[75ch] text-[0.92rem] text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div>}
      </div>
      {tabs && tabs.length > 1 && <TabsBar tabs={tabs} />}
      <div role={tabs && tabs.length > 1 ? "tabpanel" : undefined} className="grid min-w-0 gap-5">
        {typeof children === "function" ? children(cur || "") : children}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- données */

function AdminInner({ children }: { children: ReactNode }) {
  const { droits } = useAuth();
  const sec = droits.secretariat, tre = droits.tresorerie;
  const d = useCollection<Demande>(sec ? "demandes" : null), m = useCollection<Membre>(sec ? "membres" : null),
    o = useCollection<Ouvrier>(sec ? "ouvriers" : null), b = useCollection<Bien>(tre ? "biens" : null),
    f = useCollection<Operation>(tre ? "finances" : null), p = useCollection<Pasteur>("pasteurs"), c = useCollection<Centre>("centres"),
    l = useCollection<Livre>("livres"), pr = useCollection<Activite>("programme"),
    ar = useCollection<Article>("articles"), dp = useCollection<Departement>("departements"), lo = useCollection<Localite>("localites");
  const [editing, setEditing] = useState<{ entity: string; item?: Rec | null } | null>(null);
  const pending = d.data.filter((x) => x.statut === "en_attente").length;
  const value: AdminData = {
    demandes: d.data, membres: m.data, ouvriers: o.data, biens: b.data, finances: f.data, pasteurs: p.data, centres: c.data, livres: l.data, programme: pr.data,
    articles: ar.data, departements: dp.data, localites: lo.data, pending,
    centreNames: c.data.map((x) => x.nom).sort((a, b) => a.localeCompare(b)), loading: d.loading || m.loading || f.loading,
    edit: (entity, item) => setEditing({ entity, item: item as Rec | null | undefined }),
  };
  const nextCode = () => {
    const n = Math.max(0, ...b.data.map((x) => Number(String(x.code || "").replace(/\D/g, "")) || 0)) + 1;
    return `CMCI-${String(n).padStart(4, "0")}`;
  };
  return (
    <Ctx.Provider value={value}>
      <Frame pending={pending}>{children}</Frame>
      {editing && <EntityEditor entity={editing.entity} item={editing.item} centres={value.centreNames} nextCode={nextCode} onClose={() => setEditing(null)} />}
    </Ctx.Provider>
  );
}

function Bare({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg p-4">
      <div className="grid w-full max-w-[520px] gap-4 rounded-xl border border-line bg-surface p-6 sm:p-8">
        <div className="flex items-center gap-3"><Logo size={40} /><div className="leading-tight"><p className="font-display text-lg">CMCI Ngaoundéré</p><p className="text-sm text-muted">Gestion de l&apos;église</p></div></div>
        {children}
      </div>
    </div>
  );
}

export function AdminGate({ children }: { children: ReactNode }) {
  const { user, droits, loading } = useAuth();
  const path = usePathname();
  if (loading) return <Bare><Spinner /></Bare>;
  if (!user) return (
    <Bare>
      <h1 className="text-2xl">Espace de gestion</h1>
      <p className="text-muted">Connectez-vous avec un compte qui a des droits de gestion (administrateur, secrétariat ou trésorerie).</p>
      <div className="flex flex-wrap gap-2.5"><Link className="btn" href="/connexion?suite=/admin">Se connecter</Link><Link className="btn-ghost" href="/">Retour au site</Link></div>
    </Bare>
  );
  if (!droits.gestion) return (
    <Bare>
      <h1 className="text-2xl">Accès réservé</h1>
      <p className="text-muted">Votre compte n&apos;a pas encore de droits de gestion. Avec IBKEYS, demandez le rôle ADMIN, SECRETARIAT ou TRESORERIE de l&apos;application « CMCI Ngaoundéré ». Sinon, un administrateur peut vous les donner dans Gestion › Site et vision › Administrateurs, avec votre identifiant :</p>
      <code className="w-fit select-all rounded-md bg-surface-2 px-3 py-2 font-mono text-sm [overflow-wrap:anywhere]">{user.uid}</code>
      <Link className="btn-ghost w-fit" href="/">Retour au site</Link>
    </Bare>
  );
  const item = ALL.find((i) => i.href !== "/admin" && path.startsWith(i.href));
  const blocked = item && item.droit !== "tous" && !droits[item.droit];
  return <AdminInner>{blocked ? (
    <div className="grid max-w-[60ch] gap-3"><h1 className="text-2xl">Accès réservé</h1><p className="text-muted">Cette partie de la gestion n&apos;est pas ouverte à votre rôle.</p><Link className="btn-ghost w-fit" href="/admin">Retour au tableau de bord</Link></div>
  ) : children}</AdminInner>;
}
