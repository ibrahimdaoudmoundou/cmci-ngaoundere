"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Apercu2025 } from "@/components/Annee2025";
import { BookCard, BuyModal, ContactBlock, PastorBlock } from "@/components/blocks";
import { AnnonceStrip, ArticleCard, visibles } from "@/components/news";
import { Empty } from "@/components/ui";
import { useCollection, useDocument } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { sortPasteurs, sortProgramme } from "@/lib/sort";
import { CMCI_GLOBAL_URL, fshort } from "@/lib/format";
import { VISION_DEFAUT } from "@/lib/vision";
import type { Activite, Article, Centre, Departement, Livre, Localite, Pasteur, SiteConfig, Vision, WithId } from "@/lib/types";

/** En-tête de section à la manière du site mondial : petite rubrique bleue, grand titre, lien à droite. */
function SectionHead({ eyebrow, title, href, cta }: { eyebrow: string; title: string; href?: string; cta?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div><p className="eyebrow">{eyebrow}</p><h2 className="h2 mt-1">{title}</h2></div>
      {href && <Link className="inline-flex items-center gap-1.5 text-[0.95rem] font-medium" href={href}>{cta} <span aria-hidden>→</span></Link>}
    </div>
  );
}

export default function Accueil() {
  const { L, V, tr, en } = useLang();
  const { data: config } = useDocument<SiteConfig>("config/site");
  const { data: vision } = useDocument<Vision>("config/vision");
  const pasteurs = useCollection<Pasteur>("pasteurs");
  const centres = useCollection<Centre>("centres");
  const livres = useCollection<Livre>("livres");
  const prog = useCollection<Activite>("programme");
  const articles = useCollection<Article>("articles", ["publie", "==", true]);
  const deps = useCollection<Departement>("departements");
  const locs = useCollection<Localite>("localites");
  const [buy, setBuy] = useState<WithId<Livre> | null>(null);

  const ps = useMemo(() => sortPasteurs(pasteurs.data), [pasteurs.data]);
  const pr = useMemo(() => sortProgramme(prog.data).filter((p) => !p.centre || p.centre === "Église centrale").slice(0, 5), [prog.data]);
  const pub = useMemo(() => visibles(articles.data), [articles.data]);
  const annonces = pub.filter((a) => a.type === "annonce");
  const news = pub.filter((a) => a.type === "article").slice(0, 3);
  const books = livres.data.filter((b) => b.visible !== false).slice(0, 4);
  const v = { ...VISION_DEFAUT, ...Object.fromEntries(Object.entries(vision || {}).filter(([, x]) => x)) };
  const visionText = tr(v, "vision");

  return (
    <main>
      {/* ---------- Ouverture : comme le site mondial de la CMCI, photo pleine largeur sous un voile bleu nuit ---------- */}
      <section className="relative isolate overflow-hidden bg-band text-band-ink">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/photos/2025-10-evangelisation.jpg" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-band/80" aria-hidden />
        <div className="page grid items-center gap-8 py-14 sm:py-20 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div>
            <p className="text-[1rem] text-band-ink/90 sm:text-[1.05rem]">{L("Allez… et faites de toutes les nations des disciples", "Go… and make disciples of all nations")}</p>
            <h1 className="mt-4 text-[2rem] uppercase leading-[1.08] sm:text-[3rem]">
              {en ? "Christian Missionary Fellowship International" : "Communauté Missionnaire Chrétienne Internationale"}
            </h1>
            <p className="mt-2 font-display text-[1.25rem] text-sun sm:text-[1.5rem]">{L("Église de Ngaoundéré", "Ngaoundéré church")}</p>
            <p className="mt-5 max-w-[58ch] text-[1.02rem] text-band-ink/90">
              {L("Une église locale de la CMCI dans la province spirituelle de l'Adamaoua : onze centres dans les quartiers de la ville, l'Évangile porté dans les localités et les villages, sous la conduite du Pasteur Samuel Yadiaya.",
                "A local CMFI church in the spiritual province of Adamawa: eleven neighbourhood centres, the Gospel carried to localities and villages, led by Pastor Samuel Yadiaya.")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="btn" href="/programme">{L("Nous rejoindre au culte", "Join us for worship")} <span aria-hidden>→</span></Link>
              <Link className="btn-band" href="/centres">{L("Nos centres", "Our centres")}</Link>
            </div>
          </div>
          <aside className="min-w-0 rounded border border-line bg-surface p-5 text-ink" aria-label={L("Programme", "Schedule")}>
            <div className="flex items-center justify-between gap-3"><h2 className="text-[1.15rem]">{L("Cette semaine à l'église centrale", "This week at the central church")}</h2></div>
            <ul className="mt-3 grid gap-2.5">
              {pr.length ? pr.map((p) => (
                <li key={p.id} className="flex justify-between gap-3 border-b border-line pb-2.5 last:border-0 last:pb-0">
                  <span>{tr(p, "titre")}</span><span className="whitespace-nowrap text-sm tabular-nums text-green">{p.date ? fshort(p.date) : V(p.jour)} {p.heure}</span>
                </li>
              )) : <li className="text-muted">{prog.loading ? L("Chargement…", "Loading…") : L("Le programme sera publié ici.", "The schedule will be published here.")}</li>}
            </ul>
            <Link href="/programme" className="mt-3 inline-flex text-sm font-medium">{L("Tout le programme", "Full schedule")} →</Link>
          </aside>
        </div>
      </section>

      {/* ---------- Les quatre mots de la CMCI ---------- */}
      <section className="border-b border-line bg-surface">
        <div className="page grid gap-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [L("Chrétienne", "Christian"), L("Que chacun et chaque chose dans l'œuvre soit à l'image du Christ.", "That everyone and everything in the work bear the image of Christ.")],
            [L("Missionnaire", "Missionary"), L("Former, équiper et envoyer : chacun est un missionnaire, qu'il reste ou qu'il parte.", "Training, equipping and sending: everyone is a missionary, whether they stay or go.")],
            [L("Communion", "Fellowship"), L("Marcher avec le Seigneur sans nuage et vivre en profonde communion les uns avec les autres.", "Walking with the Lord without a cloud and living in deep fellowship with one another.")],
            [L("Internationale", "International"), L("Une œuvre qui part de Ngaoundéré et de l'Adamaoua vers les extrémités de la terre.", "A work reaching from Ngaoundéré and Adamawa to the ends of the earth.")],
          ].map(([t, d]) => (
            <div key={t} className="border-l-2 border-green pl-4">
              <h2 className="text-[1.05rem] uppercase">{t}</h2>
              <p className="mt-2 text-[0.95rem] text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="page grid gap-14 py-12">
        <AnnonceStrip list={annonces} />

        {/* ---------- Vision + CMCI mondiale ---------- */}
        <section className="grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="grid content-start gap-4">
            <div className="eyebrow">{L("Notre vision", "Our vision")}</div>
            <p className="font-display text-[1.25rem] font-normal leading-[1.55] sm:text-[1.45rem]">{visionText}</p>
            <div><Link href="/eglise" className="btn-ghost">{L("Découvrir notre église", "Discover our church")}</Link></div>
          </div>
          <div className="panel grid content-start gap-3 self-start border-l-2 border-l-green">
            <div className="eyebrow">{L("Une église locale, une famille mondiale", "A local church, a worldwide family")}</div>
            <p className="text-[0.95rem]">{L(
              "L'église de Ngaoundéré fait partie de la Communauté Missionnaire Chrétienne Internationale, née à Yaoundé en 1975 et présente aujourd'hui dans de nombreuses nations.",
              "The Ngaoundéré church belongs to the Christian Missionary Fellowship International, founded in Yaoundé in 1975 and present today in many nations.")}</p>
            <a href={vision?.siteMondial || CMCI_GLOBAL_URL} target="_blank" rel="noopener" className="text-sm font-semibold">{L("Visiter le site mondial de la CMCI", "Visit the CMFI worldwide website")} ↗</a>
          </div>
        </section>

        <Apercu2025 />

        {/* ---------- Pasteur + contact ---------- */}
        <section className="grid gap-6 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="panel grid gap-4"><div className="eyebrow">{L("Notre pasteur", "Our pastor")}</div>{pasteurs.loading ? <p className="text-muted">{L("Chargement…", "Loading…")}</p> : <PastorBlock p={ps[0]} />}</div>
          <div className="panel grid content-start gap-4"><div className="eyebrow">{L("Nous joindre", "Contact us")}</div><ContactBlock c={config} /></div>
        </section>

        {/* ---------- Actualités ---------- */}
        {news.length > 0 && (
          <section className="grid gap-6">
            <SectionHead eyebrow={L("Actualités", "News")} title={L("Ce que Dieu fait parmi nous", "What God is doing among us")} href="/actualites" cta={L("Toutes les actualités", "All news")} />
            <div className="grid gap-5 md:grid-cols-3">{news.map((a) => <ArticleCard key={a.id} a={a} />)}</div>
          </section>
        )}

        {/* ---------- Départements ---------- */}
        <section className="grid gap-6">
          <SectionHead eyebrow={L("Départements", "Departments")} title={L("Chacun a sa place pour servir", "There is a place for everyone to serve")} href="/departements" cta={L("Voir les départements", "See departments")} />
          {deps.data.length ? (
            <div className="flex flex-wrap gap-2.5">
              {[...deps.data].sort((a, b) => (Number(a.ordre) || 99) - (Number(b.ordre) || 99)).map((d) => (
                <Link key={d.id} href={`/departements#${d.id}`} className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink no-underline hover:border-sun">{tr(d, "nom")}</Link>
              ))}
            </div>
          ) : <Empty title={deps.loading ? L("Chargement…", "Loading…") : L("Les départements seront présentés ici", "Departments will be presented here")} />}
        </section>

        {/* ---------- Œuvre missionnaire ---------- */}
        <section className="grid items-center gap-6 overflow-hidden rounded-2xl bg-band p-6 text-band-ink sm:p-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="grid gap-3">
            <div className="eyebrow text-sun">{L("Œuvre missionnaire", "Outreach")}</div>
            <h2 className="h2">{L("Au-delà de la ville : les localités et les villages", "Beyond the city: localities and villages")}</h2>
            <p className="max-w-[56ch] text-band-muted">{L(
              "L'église de Ngaoundéré porte l'Évangile dans les localités et les villages voisins : évangélisation, communion fraternelle, prière et soutien aux familles.",
              "The Ngaoundéré church carries the Gospel to neighbouring localities and villages: evangelism, fellowship, prayer and support for families.")}</p>
            <div><Link href="/missions" className="btn-gold">{L("Découvrir l'œuvre", "Discover the outreach")}</Link></div>
          </div>
          <ul className="grid gap-2">
            {locs.data.slice(0, 5).map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 rounded-lg border border-white/15 px-4 py-2.5">
                <span className="font-semibold">{l.nom}</span><span className="text-sm text-band-muted">{V(l.type)}{l.distance ? ` · ${l.distance} km` : ""}</span>
              </li>
            ))}
            {!locs.data.length && <li className="rounded-lg border border-dashed border-white/20 px-4 py-6 text-center text-band-muted">{L("Les lieux d'implantation seront présentés ici.", "Outreach places will be listed here.")}</li>}
          </ul>
        </section>

        {/* ---------- Centres ---------- */}
        <section className="grid gap-6">
          <SectionHead eyebrow={L("Centres rattachés", "Neighbourhood centres")} title={L("L'église dans les quartiers de Ngaoundéré", "The church in Ngaoundéré's neighbourhoods")} href="/centres" cta={L("Voir la carte", "See the map")} />
          {centres.data.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {centres.data.map((c) => (
                <Link key={c.id} href={`/centres#${c.id}`} className="grid gap-1.5 rounded-xl border border-line bg-surface p-5 text-ink no-underline hover:border-sun">
                  <div className="eyebrow text-muted">{L("Quartier", "District")} {c.quartier || c.nom}</div>
                  <h3 className="text-xl">{c.nom}</h3>
                  <p className="text-sm text-muted">{c.horaires || L("Horaires à venir", "Times to be announced")}</p>
                </Link>
              ))}
            </div>
          ) : <Empty title={centres.loading ? L("Chargement…", "Loading…") : L("Les centres apparaîtront ici", "Centres will appear here")} />}
        </section>

        {/* ---------- Librairie ---------- */}
        {books.length > 0 && (
          <section className="grid gap-6">
            <SectionHead eyebrow={L("Librairie", "Bookshop")} title={L("Livres pour grandir dans la foi", "Books to grow in faith")} href="/librairie" cta={L("Toute la librairie", "Whole bookshop")} />
            <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(210px,1fr))]">{books.map((b) => <BookCard key={b.id} b={b} onBuy={setBuy} />)}</div>
          </section>
        )}
      </div>
      {buy && <BuyModal b={buy} centres={centres.data.map((c) => c.nom)} onClose={() => setBuy(null)} />}
    </main>
  );
}
