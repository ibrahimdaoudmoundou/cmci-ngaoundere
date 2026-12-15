"use client";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { waLink, waNumber } from "@/lib/whatsapp";
import { usePathname } from "next/navigation";
import { useDocument } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { CMCI_GLOBAL_URL } from "@/lib/format";
import type { SiteConfig, Vision } from "@/lib/types";
import Logo from "./Logo";

export default function Footer() {
  const { data: c } = useDocument<SiteConfig>("config/site");
  const { data: v } = useDocument<Vision>("config/vision");
  const { L } = useLang();
  const mondial = v?.siteMondial || CMCI_GLOBAL_URL;
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  const wa = waNumber(c?.whatsapp);
  return (<>
    {wa && (
      <a href={waLink(wa, L("Bonjour, je vous écris depuis le site de la CMCI Ngaoundéré.", "Hello, I'm writing from the CMFI Ngaoundéré website."))} target="_blank" rel="noopener"
        className="fixed bottom-4 right-4 z-40 flex min-h-[48px] items-center gap-2 rounded-full bg-[#1B7F4C] px-4 text-sm font-semibold text-white no-underline shadow-[0_2px_10px_rgb(5_45_92/0.25)] transition-transform duration-150 hover:bg-[#166B40] active:scale-[0.97] print:hidden"
        aria-label={L("Écrire à l'église sur WhatsApp", "Message the church on WhatsApp")}>
        <MessageCircle size={20} aria-hidden /><span className="hidden sm:inline">{L("Écrire sur WhatsApp", "WhatsApp us")}</span>
      </a>
    )}
    <footer className="mt-20 bg-band text-band-ink print:hidden">
      <div className="page grid gap-8 py-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-3">
          <div className="flex items-center gap-3"><Logo size={34} /><span className="font-display text-lg">C.M.C.I. Ngaoundéré</span></div>
          <p className="max-w-[46ch] text-sm text-band-muted">
            {L("Église locale de la Communauté Missionnaire Chrétienne Internationale, présente dans de nombreuses nations.",
              "A local church of the Christian Missionary Fellowship International, present in many nations.")}
          </p>
          <a href={mondial} target="_blank" rel="noopener" className="text-sm font-semibold text-sun">{L("Site mondial de la CMCI", "CMFI worldwide website")} ↗</a>
        </div>
        <div className="grid content-start gap-2 text-sm">
          <div className="eyebrow text-sun">{L("Découvrir", "Discover")}</div>
          {[["/eglise", L("Notre vision", "Our vision")], ["/programme", L("Vie de l'église", "Church life")], ["/departements", L("Départements", "Departments")], ["/missions", L("Œuvre missionnaire", "Outreach")], ["/actualites", L("Actualités et annonces", "News and announcements")]].map(([h, l]) => (
            <Link key={h} href={h} className="text-band-ink no-underline hover:text-sun">{l}</Link>
          ))}
        </div>
        <div className="grid content-start gap-2 text-sm">
          <div className="eyebrow text-sun">{L("Nous joindre", "Contact")}</div>
          {c?.tel && <span className="select-all">{c.tel}</span>}
          {c?.email && <span className="select-all">{c.email}</span>}
          <span className="text-band-muted">{c?.adresse || "Ngaoundéré, Adamaoua, Cameroun"}</span>
          <Link href="/connexion?suite=/admin" className="mt-2 text-band-muted no-underline hover:text-sun">{L("Espace administration", "Admin area")}</Link>
        </div>
      </div>
    </footer>
  </>);
}
