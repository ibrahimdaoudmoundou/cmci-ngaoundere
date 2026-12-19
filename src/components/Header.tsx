"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen, CalendarClock, CalendarDays, ChevronDown, Church, Home, LayoutDashboard, MapPinned, Menu, Network, Newspaper, Route, UserRound, Users, X, type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLang } from "@/lib/i18n";
import Logo from "./Logo";

interface Item { href: string; label: string; sub: string; icon: LucideIcon }

/** Menu du site : une seule barre, sans défilement horizontal.
 *  Grand écran : 4 entrées + un menu déroulant « L'église ». Téléphone et tablette : bouton Menu, panneau complet. */
export default function Header() {
  const path = usePathname();
  const { user, droits, profil } = useAuth();
  const { L, lang, setLang } = useLang();
  const [open, setOpen] = useState(false);      // panneau mobile
  const [drop, setDrop] = useState(false);      // menu déroulant « L'église »
  const dropRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { setOpen(false); setDrop(false); }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { if (open) btnRef.current?.focus(); setOpen(false); setDrop(false); } };
    const c = (e: MouseEvent) => { if (drop && dropRef.current && !dropRef.current.contains(e.target as Node)) setDrop(false); };
    addEventListener("keydown", k); addEventListener("mousedown", c);
    return () => { removeEventListener("keydown", k); removeEventListener("mousedown", c); };
  }, [open, drop]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const eglise: Item[] = [
    { href: "/eglise", label: L("Notre église", "About us"), sub: L("Vision, histoire, année 2025", "Vision, history, 2025"), icon: Church },
    { href: "/programme", label: L("Vie de l'église", "Church life"), sub: L("Cultes et réunions de la semaine", "Weekly services"), icon: CalendarDays },
    { href: "/departements", label: L("Départements", "Departments"), sub: L("Responsables et programmes", "Leaders and schedules"), icon: Network },
    { href: "/pasteurs", label: L("Pasteurs", "Pastors"), sub: L("Ceux qui servent l'église", "Those who serve"), icon: Users },
    { href: "/centres", label: L("Centres", "Centres"), sub: L("Les 11 centres sur la carte", "The 11 centres on the map"), icon: MapPinned },
    { href: "/missions", label: L("Œuvre missionnaire", "Outreach"), sub: L("Localités et villages", "Localities and villages"), icon: Route },
  ];
  const autres: Item[] = [
    { href: "/", label: L("Accueil", "Home"), sub: "", icon: Home },
    { href: "/actualites", label: L("Actualités", "News"), sub: L("Articles et annonces", "Articles and notices"), icon: Newspaper },
    { href: "/librairie", label: L("Librairie", "Bookshop"), sub: L("Livres pour grandir", "Books to grow"), icon: BookOpen },
    { href: "/rendez-vous", label: L("Rendez-vous", "Appointments"), sub: L("Rencontrer un pasteur", "Meet a pastor"), icon: CalendarClock },
  ];
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const egliseOn = eglise.some((i) => active(i.href));
  const first = (profil?.nom || user?.displayName || "").split(" ")[0];
  const compte = user ? (droits.gestion ? { href: "/admin", label: L("Gestion", "Admin"), icon: LayoutDashboard } : { href: "/mon-espace", label: first ? first : L("Mon espace", "My space"), icon: UserRound })
    : { href: "/connexion", label: L("Se connecter", "Sign in"), icon: UserRound };
  if (path.startsWith("/admin")) return null;

  const lien = (href: string, label: string, Icon: LucideIcon) => (
    <Link href={href} aria-current={active(href) ? "page" : undefined}
      className={`flex min-h-[44px] items-center gap-2 rounded-sm px-3 text-[0.94rem] font-medium no-underline transition-colors ${active(href) ? "text-green" : "text-ink hover:text-green"}`}>
      <Icon size={18} strokeWidth={1.8} aria-hidden />{label}
    </Link>
  );
  const courant = [...eglise, ...autres].find((i) => i.href !== "/" && active(i.href));
  const fil = path.startsWith("/connexion") ? L("Connexion", "Sign in") : path.startsWith("/mon-espace") ? L("Mon espace", "My space") : courant?.label;

  return (
    <header className="sticky top-0 z-40 print:hidden">
      {/* Barre principale, comme le site mondial de la CMCI */}
      <div className="border-b border-line bg-bg">
        <div className="page flex h-16 items-center gap-2">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 text-ink no-underline">
            <Logo size={38} />
            <span className="min-w-0 leading-tight">
              <span className="block font-display text-[1.02rem] font-bold">CMCI Ngaoundéré</span>
              <span className="hidden truncate text-[0.72rem] text-muted sm:block xl:hidden 2xl:block">{L("Communauté Missionnaire Chrétienne Internationale", "Christian Missionary Fellowship International")}</span>
            </span>
          </Link>

          <nav aria-label={L("Navigation principale", "Main navigation")} className="ml-auto hidden items-center xl:flex">
            {lien("/", L("Accueil", "Home"), Home)}
            <div ref={dropRef} className="relative">
              <button onClick={() => setDrop((d) => !d)} aria-expanded={drop} aria-haspopup="true"
                className={`flex min-h-[44px] items-center gap-2 rounded-sm px-3 text-[0.94rem] font-medium transition-colors ${egliseOn || drop ? "text-green" : "text-ink hover:text-green"}`}>
                <Church size={18} strokeWidth={1.8} aria-hidden />{L("L'église", "The church")}<ChevronDown size={15} aria-hidden className={`transition-transform duration-200 ${drop ? "rotate-180" : ""}`} />
              </button>
              {drop && (
                <div className="menu-in absolute left-1/2 top-full z-50 mt-2 grid w-[560px] -translate-x-1/2 grid-cols-2 gap-1 rounded border border-line bg-surface p-2 text-ink shadow-[0_12px_32px_rgb(15_27_62/0.14)]">
                  {eglise.map((i) => (
                    <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined}
                      className={`flex items-start gap-3 rounded-sm p-3 no-underline hover:bg-surface-2 ${active(i.href) ? "bg-gold-soft" : ""}`}>
                      <i.icon size={20} aria-hidden className="mt-0.5 flex-none text-green" />
                      <span><span className="block font-semibold text-ink">{i.label}</span><span className="text-[0.82rem] text-muted">{i.sub}</span></span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
            {lien("/actualites", L("Actualités", "News"), Newspaper)}
            {lien("/librairie", L("Librairie", "Bookshop"), BookOpen)}
            {lien("/rendez-vous", L("Rendez-vous", "Appointments"), CalendarClock)}
          </nav>
          <div className="ml-auto flex flex-none items-center gap-2 xl:ml-3">
            <Link href={compte.href} className="btn-ghost btn-sm hidden sm:inline-flex"><compte.icon size={16} aria-hidden />{compte.label}</Link>
            <button ref={btnRef} onClick={() => setOpen(true)} aria-expanded={open} aria-controls="menu-mobile"
              className="flex min-h-[44px] items-center gap-2 rounded-sm border border-line bg-surface px-3 text-sm font-medium text-ink hover:border-green hover:text-green xl:hidden">
              <Menu size={20} aria-hidden />{L("Menu", "Menu")}
            </button>
          </div>
        </div>
      </div>
      {/* Seconde barre : page en cours et langues */}
      <div className="border-b border-line bg-surface">
        <div className="page flex h-11 items-center justify-between gap-3">
          <nav aria-label={L("Fil d'Ariane", "Breadcrumb")} className="min-w-0 truncate text-[0.88rem] text-muted">
            {fil ? <><Link href="/" className="text-muted no-underline hover:text-ink">{L("Accueil", "Home")}</Link><span aria-hidden className="mx-2">/</span><span className="text-ink">{fil}</span></> : L("Église locale de la CMCI à Ngaoundéré", "CMFI local church in Ngaoundéré")}
          </nav>
          <div className="flex flex-none" role="group" aria-label="Langue / Language">
            {(["fr", "en"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
                className={`min-h-[36px] min-w-[44px] rounded-sm px-3 text-[0.82rem] font-medium uppercase ${lang === l ? "bg-green text-on-green" : "text-ink hover:text-green"}`}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Téléphone et tablette : panneau plein écran, tout visible sans défilement horizontal */}
      {open && (
        <div id="menu-mobile" role="dialog" aria-modal="true" aria-label={L("Menu", "Menu")} className="fixed inset-0 z-50 xl:hidden">
          <div className="absolute inset-0 bg-band/60" onClick={() => setOpen(false)} aria-hidden />
          <div className="panel-in absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col bg-surface text-ink">
            <div className="flex h-16 flex-none items-center justify-between border-b border-line px-4">
              <span className="font-display text-lg">{L("Menu", "Menu")}</span>
              <button onClick={() => setOpen(false)} className="grid h-11 w-11 place-items-center rounded-md hover:bg-surface-2" aria-label={L("Fermer le menu", "Close menu")}><X size={22} /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <nav aria-label={L("Navigation principale", "Main navigation")} className="grid gap-5">
                <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
                  {autres.map((i) => (
                    <li key={i.href}><Link href={i.href} aria-current={active(i.href) ? "page" : undefined}
                      className={`flex min-h-[52px] items-center gap-2.5 rounded-lg border px-3 text-[0.95rem] font-semibold no-underline ${active(i.href) ? "border-green bg-gold-soft text-ink" : "border-line text-ink hover:bg-surface-2"}`}>
                      <i.icon size={19} aria-hidden className="flex-none text-green" />{i.label}</Link></li>
                  ))}
                </ul>
                <div className="grid gap-1">
                  <p className="px-1 text-[0.8rem] font-semibold text-muted">{L("L'église", "The church")}</p>
                  {eglise.map((i) => (
                    <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 no-underline ${active(i.href) ? "bg-gold-soft" : "hover:bg-surface-2"}`}>
                      <i.icon size={20} aria-hidden className="flex-none text-green" />
                      <span><span className="block font-semibold text-ink">{i.label}</span><span className="text-[0.82rem] text-muted">{i.sub}</span></span>
                    </Link>
                  ))}
                </div>
              </nav>
            </div>
            <div className="grid flex-none gap-2.5 border-t border-line bg-band p-4">
              <div className="flex overflow-hidden rounded-sm border border-white/30 text-sm font-medium" role="group" aria-label="Langue / Language">
                {(["fr", "en"] as const).map((l) => (
                  <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={`min-h-[44px] flex-1 ${lang === l ? "bg-sun text-band" : "text-band-ink hover:bg-white/10"}`}>{l === "fr" ? "Français" : "English"}</button>
                ))}
              </div>
              <Link href={compte.href} className="btn-gold w-full"><compte.icon size={18} aria-hidden />{compte.label}</Link>
              {user && droits.gestion && <Link href="/mon-espace" className="btn-band w-full">{L("Mon espace", "My space")}</Link>}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
