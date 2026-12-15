"use client";
import { collection, doc, getDoc, getDocs, query, where, writeBatch, type DocumentData } from "firebase/firestore";
import { fbDb } from "./firebase";
import { nowIso } from "./format";

/**
 * Contenu public de l'église tiré de ses documents : fiche de collecte (décembre 2026), histoire de l'église
 * (témoignages des sœurs Annette Alladoum et Blanchette Mandeng), présentation 2025, semaine de la jeunesse 2026,
 * rapport du ministère aux enfants 2025, fardeaux des camps et statistiques de l'ECSD-MNE 2021.
 * Ce fichier est public (dépôt GitHub) : l'église a autorisé la publication des numéros des pasteurs et responsables.
 *
 * L'import est sans risque : un élément déjà modifié dans « Gestion » (champ « maj ») n'est jamais écrasé.
 * Les positions de centres et de localités marquées « approx » sont à vérifier sur place.
 */
type Docs = Record<string, DocumentData>;

const P = (s: string) => s.trim().replace(/\n +/g, "\n");

/** Coordonnées publiques (fiche de collecte remplie par l'église, décembre 2026). */
const CONFIG: DocumentData = {
  tel: "693 28 96 97 · 653 56 37 37", whatsapp: "693 28 96 97", email: "cmcingaoundere@gmail.com",
  horaires: "Du lundi au samedi, 9 h – 17 h",
  adresse: "Centre chrétien de Haut-Plateau (entrée Mbideng), Ngaoundéré, Adamaoua, Cameroun",
  momo: "Orange Money : 695 94 72 94 · MTN MoMo : 678 12 42 52 — au nom de Yomani Albertine",
  facebook: "Cmci Ngaoundere", youtube: "Cmci Ngaoundéré",
  messageAccueil: "« Allez donc dans le monde entier, faites des disciples parmi tous les peuples, baptisez-les au nom du Père, du Fils et du Saint-Esprit, et apprenez-leur à obéir à tout ce que je vous ai prescrit. Et voici : je suis moi-même avec vous chaque jour, jusqu'à la fin du monde. » Matthieu 28:19-20",
};

/** Présentation de l'église locale (page « Notre église »). Vision, mission et valeurs : textes validés par l'église. */
const VISION: DocumentData = {
  histoireLocale: P(`L'Église à Ngaoundéré est une église locale de la Communauté Missionnaire Chrétienne Internationale, dans la province spirituelle de l'Adamaoua. L'œuvre a commencé en 1984 par une petite cellule de prière et des jeûnes de trois jours ; elle s'est affermie lors des passages du frère Zacharias Tanee Fomum, malgré les persécutions des premières années.
    Sous la conduite du Pasteur Samuel Yadiaya, au service à Ngaoundéré depuis 2012, elle rassemble aujourd'hui plus de 4 500 fidèles dans onze centres de quartier et porte l'Évangile dans les localités et les villages de l'Adamaoua, dans la vision d'une Méga Église à Ngaoundéré.`),
  histoireLocale_en: P(`The Ngaoundéré church is a local church of the Christian Missionary Fellowship International, in the spiritual province of Adamawa. The work began in 1984 with a small prayer cell and three-day fasts, and was established through the visits of Brother Zacharias Tanee Fomum, despite the persecutions of the early years.
    Led by Pastor Samuel Yadiaya, who has served in Ngaoundéré since 2012, it now gathers more than 4,500 believers in eleven neighbourhood centres and carries the Gospel to the localities and villages of Adamawa, with the vision of a Mega Church in Ngaoundéré.`),
};

const resp = (nom: string, titre: string, centre: string, ordre: number, bio: string, bio_en: string) =>
  ({ nom, titre, centre, ordre, rdv: true, photo: "", bio, bio_en });

/** Pasteurs et responsables (fiche de collecte, sections 3 et 4). Téléphones : utilisés pour les rendez-vous et les messages WhatsApp, non affichés sur le site public. */
const TELS: Record<string, string> = {"samuel-yadiaya": "699 58 20 08", "baha-jacques": "674 87 17 05 · 698 19 32 84", "paul-elanga": "697 01 51 19 · 688 51 76 99", "thomas-ropou": "679 62 07 83 · 699 45 84 01", "samuel-godjo": "697 53 86 53", "enow-robert": "679 96 39 46 · 699 53 00 83", "alphonse-kaimo": "696 30 93 63", "jean-claude-ania": "697 45 27 45", "nathan-tchakounte": "657 46 03 13", "alain-afnassa": "676 21 19 51", "abdoulaye-konai": "670 32 25 00 · 694 07 79 90", "veronique-abbou": "699 11 29 21"};
const PASTEURS_: Docs = {
  "samuel-yadiaya": {
    nom: "Samuel Yadiaya", titre: "Pasteur principal", centre: "Siège", ordre: 1, rdv: true, photo: "",
    bio: P(`Serviteur de Dieu, Pasteur principal de l'Église à Ngaoundéré depuis 2012 et connu comme Révérend dans la Communauté Missionnaire Chrétienne Internationale. Marié à Blandine Yadiaya, il est père de famille.
      L'église le connaît comme un père spirituel, apprécié pour son amour et pour son soutien spirituel et matériel aux jeunes, en particulier aux étudiants de Ngaoundéré.
      Il reçoit du lundi au dimanche, de 9 h à 16 h, pour un conseil, la prière, le brisement des liens, la préparation au mariage ou au baptême, un suivi ou une visite.`),
    bio_en: P(`Servant of God and Senior Pastor of the Ngaoundéré church since 2012, known as Reverend in the Christian Missionary Fellowship International. He is married to Blandine Yadiaya and is a father.
      The church knows him as a spiritual father, loved for his care and for his spiritual and material support to young people, especially the students of Ngaoundéré.
      He receives visitors Monday to Sunday, 9 am – 4 pm, for counsel, prayer, breaking of bonds, marriage or baptism preparation, follow-up or visits.`),
  },
  "baha-jacques": resp("Baha Jacques", "Pasteur", "Baladji", 2,
    "Pasteur du centre de Baladji, missionnaire, responsable du Ministère des Jeunes et Étudiants et coordonnateur de l'œuvre de la jeunesse dans le Grand Nord du Cameroun. Il conduit aussi le département de l'évangélisation.",
    "Pastor of the Baladji centre, missionary, leader of the Youth and Students Ministry and coordinator of youth work in northern Cameroon. He also leads the evangelism department."),
  "paul-elanga": resp("Paul Elanga", "Pasteur", "Haut-Plateau", 3,
    "Pasteur du centre de Haut-Plateau, le plus grand centre de la ville. Converti en 1987, il fait partie des premiers disciples de l'Église à Ngaoundéré.",
    "Pastor of the Haut-Plateau centre, the largest in the city. Converted in 1987, he is one of the first disciples of the Ngaoundéré church."),
  "thomas-ropou": resp("Thomas Ropou", "Pasteur", "Marza", 4, "Pasteur du centre de Marza.", "Pastor of the Marza centre."),
  "samuel-godjo": resp("Samuel Godjo", "Pasteur", "Setuba", 5, "Pasteur du centre de Setuba et enseignant au Lycée classique de Ngaoundéré.", "Pastor of the Setuba centre and teacher at the Lycée classique of Ngaoundéré."),
  "enow-robert": resp("Enow Robert", "Pasteur", "Gada-Mabanga II (Calme)", 6, "Pasteur du centre de Gada-Mabanga, ancien conducteur à Camrail.", "Pastor of the Gada-Mabanga centre, a former Camrail train driver."),
  "alphonse-kaimo": resp("Alphonse Kaïmo", "Pasteur", "Gada-Mabanga I (Centre)", 7, "Pasteur du centre de Gada-Mabanga, à dix mètres de la route principale.", "Pastor of the Gada-Mabanga centre, ten metres from the main road."),
  "jean-claude-ania": resp("Jean-Claude Ania", "Pasteur", "Nord-Cifan (Rep-Yanga)", 8, "Pasteur du centre de Nord-Cifan (Rep-Yanga).", "Pastor of the Nord-Cifan (Rep-Yanga) centre."),
  "nathan-tchakounte": resp("Nathan Tchakounté", "Pasteur", "Selbé-Darang", 9, "Dirigeant du centre de Selbé-Darang, sous la coordination du Pasteur Baha Jacques. Il est aussi adjoint de School Conquest.", "Leader of the Selbé-Darang centre under Pastor Baha Jacques's coordination, and deputy of School Conquest."),
  "alain-afnassa": resp("Alain Afnassa", "Responsable de centre", "Béka", 10, "Responsable du centre de Béka.", "Leader of the Béka centre."),
  "abdoulaye-konai": resp("Abdoulaye Konaï", "Pasteur", "Wakwa", 11, "Missionnaire métropolitain et dirigeant du centre de Wakwa.", "Metropolitan missionary and leader of the Wakwa centre."),
  "veronique-abbou": resp("Véronique Abbou", "Pasteur", "Youkou", 12, "Dirigeante du centre de Youkou et cheffe du département de la louange.", "Leader of the Youkou centre and head of the worship department."),
};

const PASTEURS: Docs = Object.fromEntries(Object.entries(PASTEURS_).map(([id, p]) => [id, { ...p, tel: TELS[id] || "" }]));

const H = (...l: string[]) => l.join("\n");
const SEM = ["Mardi · Enseignement · 16 h – 20 h", "Mercredi · Réunion d'assemblée · 16 h – 18 h", "Vendredi · Nuit de prière · 19 h – 5 h", "Dimanche · Culte · 9 h – 12 h"];

/** Onze centres de quartier (fiche de collecte, section 5). Positions à relever sur place (Google Maps, appui long). */
const CENTRES: Docs = {
  "haut-plateau": { nom: "Haut-Plateau", quartier: "Haut-Plateau", responsable: "Pasteur Paul Elanga", tel: "697 01 51 19", fideles: 1630, horaires: H(...SEM), adresse: "Entrée Mbideng — hall du Centre chrétien de Haut-Plateau", photo: "/photos/haut-plateau-agneaux.jpg", lat: 7.315, lng: 13.599, approx: true },
  baladji: { nom: "Baladji", quartier: "Baladji I", responsable: "Pasteur Baha Jacques", tel: "698 19 32 84", fideles: 1500, horaires: H(SEM[0], SEM[1], "Jeudi · Réunion de prière · 16 h – 20 h", SEM[2], SEM[3]), adresse: "Après la laverie", lat: 7.333, lng: 13.577, approx: true },
  gadamabanga: { nom: "Gada-Mabanga I (Centre)", quartier: "Gada-Mabanga I", responsable: "Pasteur Alphonse Kaïmo", tel: "696 30 93 63", fideles: 200, horaires: H(...SEM), adresse: "À 10 m de la route principale", lat: 7.336, lng: 13.596, approx: true },
  "gadamabanga-2": { nom: "Gada-Mabanga II (Calme)", quartier: "Gada-Mabanga II", responsable: "Pasteur Enow Robert", tel: "699 53 00 83", fideles: 24, horaires: H(...SEM), adresse: "Gada-Mabanga II", lat: "", lng: "" },
  setuba: { nom: "Setuba", quartier: "Setuba", responsable: "Pasteur Samuel Godjo", tel: "697 53 86 53", fideles: 350, horaires: H(...SEM), adresse: "Setuba", lat: "", lng: "" },
  "selbe-darang": { nom: "Selbé-Darang", quartier: "Selbé-Darang", responsable: "Nathan Tchakounté", tel: "657 46 03 13", fideles: 200, horaires: H(...SEM), adresse: "Au niveau des résidences du colonel Ndjoka", lat: "", lng: "" },
  beka: { nom: "Béka", quartier: "Béka", responsable: "Alain Afnassa", tel: "676 21 19 51", fideles: 350, horaires: H(...SEM), adresse: "Derrière les quincailleries fermées, au niveau de l'hôtel", lat: "", lng: "" },
  "nord-cifan": { nom: "Nord-Cifan (Rep-Yanga)", quartier: "Nord-Cifan", responsable: "Pasteur Jean-Claude Ania", tel: "697 45 27 45", fideles: 134, horaires: H(...SEM), adresse: "Avant la pépinière", lat: "", lng: "" },
  wakwa: { nom: "Wakwa", quartier: "Wakwa", responsable: "Abdoulaye Konaï", tel: "694 07 79 90", fideles: 40, horaires: H(...SEM), adresse: "Wakwa", lat: 7.266, lng: 13.552, approx: true },
  marza: { nom: "Marza", quartier: "Marza", responsable: "Pasteur Thomas Ropou", tel: "699 45 84 01", fideles: 130, horaires: H(...SEM), adresse: "Après le pont", lat: "", lng: "" },
  youkou: { nom: "Youkou", quartier: "Youkou", responsable: "Véronique Abbou", horaires: H(...SEM), lat: "", lng: "" },
};

const A = (titre: string, titre_en: string, jour: string, heure: string, heureFin: string, lieu: string, description: string, description_en: string) =>
  ({ titre, titre_en, jour, heure, heureFin, lieu, centre: "Église centrale", description, description_en });
const POLES = "Dans les pôles de l'église : Baladji, Haut-Plateau, Béka, Gada-Mabanga";

/** Programme de l'église centrale (fiche de collecte, section 6). */
const PROGRAMME: Docs = {
  "nuit-vision-lundi": A("Nuit de prière de la vision", "Vision prayer night", "Lundi", "22 h 00", "4 h 00", "Hall du Centre de Haut-Plateau", "Nuit de prière pour l'accomplissement de la vision de l'église.", "A night of prayer for the fulfilment of the church's vision."),
  "enseignement-mardi": A("Enseignement", "Teaching", "Mardi", "16 h 00", "19 h 30", POLES, "Enseignement de la Parole de Dieu dans les quatre pôles de l'église.", "Teaching of God's Word in the church's four hubs."),
  "assemblee-mercredi": A("Réunion d'assemblée", "Assembly meeting", "Mercredi", "16 h 00", "18 h 00", "Dans les assemblées de la ville", "Chaque assemblée se réunit dans son quartier.", "Each assembly meets in its neighbourhood."),
  "prison-jeudi": A("Enseignement à la prison centrale", "Teaching at the central prison", "Jeudi", "8 h 00", "10 h 00", "Prison centrale de Ngaoundéré", "Le département des œuvres de miséricorde enseigne les détenus : Bible, livres du frère Zach et message de Bertoua.", "The works-of-mercy department teaches inmates: the Bible, Brother Zach's books and the Bertoua message."),
  "priere-jeudi": A("Réunion de prière", "Prayer meeting", "Jeudi", "16 h 00", "20 h 00", "Centre de Baladji", "", ""),
  "nuit-priere-vendredi": A("Nuit de prière", "Prayer night", "Vendredi", "19 h 00", "5 h 00", POLES, "", ""),
  "siege-samedi": A("Siège d'impact", "Impact prayer siege", "Samedi", "7 h 00", "19 h 00", POLES, "Une journée entière de prière.", "A full day of prayer."),
  "culte-dimanche": A("Culte du dimanche", "Sunday service", "Dimanche", "9 h 00", "12 h 00", "Dans les centres de la ville", "Chaque dimanche, les fidèles se réunissent dans le centre de leur quartier.", "Every Sunday, believers meet in their neighbourhood centre."),
  "traversee-2026": { titre: "Traversée : veillée d'action de grâces", titre_en: "Crossover: thanksgiving night", centre: "Église centrale", jour: "", date: "2026-12-31", heure: "19 h 00", heureFin: "", lieu: "Hall de Haut-Plateau",
    description: "Cérémonie d'action de grâces pour passer de 2026 à 2027 dans la présence du Seigneur.", description_en: "A thanksgiving service to cross from 2026 into 2027 in the Lord's presence." },
};

const D = (ordre: number, nom: string, nom_en: string, responsable: string, adjoint: string, contact: string, description: string, description_en: string, programmes = "", photo = "") =>
  ({ ordre, nom, nom_en, responsable, adjoint, contact, description, description_en, programmes, photo });

/** Départements (fiche de collecte, section 7). */
const DEPARTEMENTS: Docs = {
  jeunesse: D(1, "Ministère des Jeunes et Étudiants", "Youth and Students Ministry", "Pasteur Baha Jacques", "Nana Gado Joseph", "693 28 96 97",
    "Dirigé par le Pasteur Baha Jacques, coordonnateur de l'œuvre de la jeunesse dans le Grand Nord du Cameroun, ce ministère combat sur plusieurs fronts : School Conquest, la chorale des jeunes, le comité d'organisation des camps provinciaux et la semaine de la jeunesse. Une jeunesse centrée sur Dieu découvre son but, son sens et sa joie : elle est l'avenir de l'Église.",
    "Led by Pastor Baha Jacques, coordinator of youth work in northern Cameroon, this ministry works on several fronts: School Conquest, the youth choir, the provincial camp committee and youth week. Young people centred on God discover their purpose, meaning and joy: they are the future of the Church.",
    "Février | | Semaine de la jeunesse | Ngaoundéré\nAvril | | Camp provincial des jeunes | Ngaoundéré"),
  enfants: D(2, "Ministère aux enfants (les Agneaux)", "Children's ministry (the Lambs)", "Esther Baha", "Laure Maffonang", "676 57 55 84 · 655 53 64 90",
    "Le ministère prend en charge les agneaux du Seigneur dans les centres de la ville et ses localités, pour les préparer à la vie chrétienne et leur donner les bases de notre ministère : groupes de proximité, campagnes d'évangélisation, retraites avec les enfants, prière et jeûne. En 2025 : 47 ministres, 1 517 enfants dont 457 réguliers, dans 10 centres. Personne à contacter : Laure Maffonang.",
    "The ministry cares for the Lord's lambs in the city centres and localities, preparing them for Christian life: neighbourhood groups, evangelism campaigns, children's retreats, prayer and fasting. In 2025: 47 ministers and 1,517 children (457 regular) in 10 centres.",
    "Mars | 12 h | Journée de louange des enfants | Église centrale\nJuillet | | Camp des agneaux | \nSeptembre | | Retraite des enfants | ", "/photos/enfants-haut-plateau.jpg"),
  louange: D(3, "Louange", "Worship", "Véronique Abbou", "", "", "Conduire l'église dans la louange et l'adoration.", "Leading the church in praise and worship."),
  chorale: D(4, "Chorale des jeunes « Semeur »", "“Semeur” youth choir", "Charlène Ngo-Mandeng", "Pierrette Nginfing", "693 37 30 01",
    "Faire descendre la présence de Dieu par la louange et l'adoration.", "Drawing God's presence through praise and worship."),
  evangelisation: D(5, "Évangélisation", "Evangelism", "Pasteur Baha Jacques", "Albertine Yomani", "695 94 72 94",
    "Prêcher l'Évangile et gagner les âmes pour le Seigneur, dans la ville et dans les localités.", "Preaching the Gospel and winning souls for the Lord, in the city and the localities.",
    "Octobre | | Évangélisation de l'église | Ville et localités"),
  "school-conquest": D(6, "School Conquest (AASE)", "School Conquest (AASE)", "Nana Gado Joseph", "Nathan Tchakounté", "693 28 96 97 · 657 46 03 13",
    "Association pour l'assistance et le suivi des enfants, élèves et étudiants. Arracher les jeunes de Ngaoundéré à la drogue, à l'alcool et aux mauvaises compagnies, et les ramener à une vie saine, disciplinée et utile pour Dieu : causeries dans les établissements, campagnes de sensibilisation, visites, suivi des jeunes en difficulté, sport, témoignages d'anciens dépendants libérés et prière.",
    "Association for the support of children, pupils and students. Freeing Ngaoundéré's young people from drugs, alcohol and bad company: talks in schools, awareness campaigns, visits, follow-up of young people in difficulty, sport, testimonies and prayer.",
    "Février | Matin | Conférences dans les lycées et collèges | Ville de Ngaoundéré"),
  camps: D(7, "Camps provinciaux", "Provincial camps", "Toue Gotier", "Chantal Mama", "699 08 06 72",
    "Organiser les camps provinciaux de la jeunesse dans la province spirituelle de l'Adamaoua.", "Organising the provincial youth camps in the spiritual province of Adamawa.",
    "Avril | | Camp provincial des jeunes | Ngaoundéré"),
  misericorde: D(8, "Œuvres de miséricorde", "Works of mercy", "Ginette Nana", "Viviane Konga", "657 20 80 85",
    "Apporter le royaume des cieux aux personnes : nourrir les affamés, vêtir les démunis, visiter les malades et les prisonniers, consoler les affligés et prier. Chaque jeudi, l'équipe enseigne les 85 détenus de la prison centrale : la Bible, les livres du frère Zach et le message de Bertoua. L'assemblée de la prison lit actuellement « Le chemin de la sanctification ».",
    "Bringing the kingdom of heaven to people: feeding the hungry, clothing the poor, visiting the sick and prisoners, comforting and praying. Every Thursday the team teaches the 85 inmates of the central prison.",
    "Jeudi | 8 h 30 – 10 h 30 | Enseignement des détenus | Prison centrale de Ngaoundéré"),
  finances: D(9, "Finances", "Finance", "Marceline Adamou", "Emmanuel Housseini", "697 08 83 20",
    "Susciter les finances dans l'Église à Ngaoundéré, les répartir entre les centres de la ville et subvenir aux besoins urgents, sans oublier la province spirituelle de l'Adamaoua et la conquête du monde, sous le regard du Seigneur et du Pasteur Samuel Yadiaya.",
    "Raising funds in the Ngaoundéré church, sharing them among the city centres and meeting urgent needs, including the spiritual province of Adamawa and world mission."),
  communication: D(10, "Secrétariat et communication", "Secretariat and communication", "Nana Gado Joseph", "", "693 28 96 97",
    "Enregistrer, diffuser et faire connaître les messages et les événements de l'église (évangélisations, réunions, camps), en version numérique et par d'autres moyens. L'équipe compte plusieurs informaticiens.",
    "Recording, broadcasting and publicising the church's messages and events (evangelism, meetings, camps), digitally and otherwise."),
  "bureau-leader": D(11, "Bureau du leader", "Leader's office", "Nana Gado Joseph", "", "693 28 96 97",
    "Organiser les rendez-vous du Pasteur, l'accompagner dans ses tournées, le servir au bureau, prier et jeûner avec lui, et lui rendre compte à temps des activités, cérémonies, ministères et centres de la zone de Ngaoundéré.",
    "Organising the Pastor's appointments, accompanying him on his visits, serving at the office, praying and fasting with him and reporting on all the activities of the Ngaoundéré area."),
};

const ECSD = (nom: string, n: number) => ({ nom, type: "Localité", lat: "", lng: "", approx: true, fideles: "", distance: "", depuis: "", frequence: "",
  activites: "Évangélisation, formation de disciples", activites_en: "Evangelism, disciple-making",
  description: `Localité où l'œuvre est implantée : ${n} participant${n > 1 ? "s" : ""} à l'ECSD-MNE de Ngaoundéré en 2021.`,
  description_en: `A locality where the work is established: ${n} participant${n > 1 ? "s" : ""} at the 2021 ECSD-MNE in Ngaoundéré.` });

/** Localités de l'œuvre (missions 2026 et statistiques de l'ECSD-MNE 2021). */
const LOCALITES: Docs = {
  baoussi: ECSD("Baoussi", 10),
  belel: ECSD("Belel", 1),
  borongo: ECSD("Borongo", 1),
  dang: ECSD("Dang", 5),
  danhou: ECSD("Danhou", 1),
  djaba: ECSD("Djaba", 1),
  foulbi: ECSD("Foulbi", 1),
  fragon: ECSD("Fragon", 3),
  home: ECSD("Home", 2),
  kades: ECSD("Kadès", 1),
  koubadje: ECSD("Koubadje", 2),
  likok: ECSD("Likok", 1),
  madingring: ECSD("Madingring", 1),
  mbe: ECSD("Mbé", 1),
  mbem: ECSD("Mbem", 2),
  "ndom-benoue": ECSD("Ndom-Bénoué", 3),
  "nom-kandi": ECSD("Nom-Kandi", 3),
  toubaka: ECSD("Toubaka", 3),
  touboro: ECSD("Touboro", 4),
  wack: ECSD("Wack", 1),
  vogzom: ECSD("Vogzom", 10),
  yandea: ECSD("Yandéa", 1),

  meiganga: { nom: "Meiganga", type: "Localité", lat: 6.517, lng: 14.3, approx: true, fideles: "", distance: "", depuis: "", frequence: "",
    activites: "Ministère de plein salut, exhortation sur le but quinquennal, évangélisation des jeunes", activites_en: "Full-salvation ministry, exhortation on the five-year goal, youth evangelism",
    description: "Mission de la jeunesse en février 2026 : 42 participants, 28 repentances et 40 jeunes engagés pour l'accomplissement du but quinquennal.",
    description_en: "Youth mission in February 2026: 42 participants, 28 repentances and 40 young people committed to the five-year goal." },
  mbaka: { nom: "Mbaka", type: "Village", lat: "", lng: "", approx: true, fideles: "", distance: "", depuis: "", frequence: "",
    activites: "Ministère de plein salut, évangélisation", activites_en: "Full-salvation ministry, evangelism",
    description: "Mission de la jeunesse en février 2026 : 50 participants venus de 3 localités, 28 repentances et 10 engagements.",
    description_en: "Youth mission in February 2026: 50 participants from 3 localities, 28 repentances and 10 commitments." },
  tignere: { nom: "Tignère", type: "Localité", lat: 7.367, lng: 12.65, approx: true, fideles: "", distance: "", depuis: "", frequence: "",
    responsable: "Pasteur Emmanuel Djaryang",
    activites: "Retraite spirituelle des jeunes du Faro-et-Déo, guérison et délivrance", activites_en: "Youth spiritual retreat for Faro-et-Déo, healing and deliverance",
    description: "Retraite des 7 et 8 février 2026 : 56 disciples de 2 localités, 22 jeunes engagés à prêcher à 600 personnes par an, 26 délivrances, 13 guérisons et 22 personnes remplies du Saint-Esprit.",
    description_en: "Retreat on 7–8 February 2026: 56 disciples from 2 localities, 22 young people committed to preach to 600 people a year, 26 deliverances, 13 healings and 22 people filled with the Holy Spirit." },
  ngaoundal: { nom: "Ngaoundal", type: "Localité", lat: 6.467, lng: 13.267, approx: true, fideles: "", distance: "", depuis: "", frequence: "",
    activites: "Sièges provinciaux de prière", activites_en: "Provincial prayer sieges",
    description: "L'église participe aux sièges provinciaux organisés à Ngaoundal.",
    description_en: "The church takes part in the provincial sieges held in Ngaoundal." },
};

const ARTICLES: Docs = {
  "histoire-eglise": {
    type: "article", publie: true, epingle: false, date: "2026-12-15", auteur: "Église à Ngaoundéré", image: "/photos/2025-10-culte.jpg",
    titre: "Aux origines de l'Église à Ngaoundéré (1984 – 1989)", titre_en: "The beginnings of the Ngaoundéré church (1984 – 1989)",
    resume: "Une cellule de prière, des jeûnes de trois jours, les passages du frère Zach et des années de persécution : l'histoire racontée par les sœurs Annette Alladoum et Blanchette Mandeng.",
    resume_en: "A prayer cell, three-day fasts, Brother Zach's visits and years of persecution: the story told by Sisters Annette Alladoum and Blanchette Mandeng.",
    contenu: P(`Quand la sœur Annette Alladoum arrive à Ngaoundéré à la fin de 1984, il n'y a pas encore d'assemblée. Le frère Zacharias Tanee Fomum a déjà parcouru l'Adamaoua jusqu'à Tibati, mais il ne reste qu'une petite cellule de prière, dans la maison des Adamou au quartier Norvégien. Avec les frères Adamou Jean et Iya Moussa, elle commence des jeûnes de trois jours, du lundi au mercredi, et une prière chaque mercredi. Peu à peu, les autres sont encouragés et l'on se retrouve en assemblée.

      L'église s'affermit lors des passages du frère Zach, en particulier en 1986 : une retraite de dix jours, l'enseignement, la traduction de livres et le baptême dans le Saint-Esprit. Les réunions prennent leur forme : intercession avec jeûne le mercredi, évangélisation le dimanche, rupture du pain le soir. L'assemblée se tient alors chez la sœur Annette, à Tongo Pastoral, où l'on se retrouve parfois à vingt-cinq. On évangélise à l'ENSIAC et à Dang, et l'on fait des marches de prière, du Grand Marché jusqu'à l'aéroport, pour réclamer la ville de Ngaoundéré au Seigneur.

      Viennent ensuite les foyers qui portent l'œuvre : les Ndjama, les Mandeng, les Koumtoudji, les Adamou. Le frère Célestin Mandeng reçoit du frère Zach une parole : rester à Ngaoundéré et y établir une église de mille membres. Jeûnes missionnaires, prières sur le mont Ngaoundéré et marches de quartier en quartier se succèdent pour établir la seigneurie de Jésus-Christ sur la ville.

      Ces années sont aussi celles de la persécution. Les livres du frère Zach sont recherchés ; plusieurs frères sont arrêtés et emprisonnés pour les avoir possédés. En prison, le frère Mandeng prêche aux détenus et plusieurs donnent leur vie au Seigneur. À chaque fois, Dieu suscite une intervention et les frères sont libérés. Les frères persévèrent et refusent de se séparer de la vision reçue.

      Quand la sœur Annette quitte Ngaoundéré en novembre 1989, l'église est assise : un centre chez les Ndjama, un autre conduit par les frères Pierre et Adamou, et une assemblée dans sa maison. Le frère Ndjama coordonne l'œuvre dans la province : c'est le début de la province spirituelle de l'Adamaoua. Aujourd'hui, sous la conduite du Pasteur Samuel Yadiaya, l'église compte onze centres et plus de 4 500 fidèles.`),
    contenu_en: P(`When Sister Annette Alladoum arrived in Ngaoundéré at the end of 1984, there was no assembly yet, only a small prayer cell in the Adamou home. With Brothers Adamou Jean and Iya Moussa she began three-day fasts and Wednesday prayer, and the believers gradually gathered as an assembly.

      The church was established through Brother Zacharias Tanee Fomum's visits, especially in 1986: a ten-day retreat, teaching and baptism in the Holy Spirit. Meetings took shape — Wednesday intercession with fasting, Sunday evangelism, breaking of bread — and prayer walks claimed the city for the Lord.

      These were also years of persecution: Brother Zach's books were searched for and several brothers were imprisoned, yet God intervened each time and they persevered. By November 1989 the church had several centres, and Brother Ndjama coordinated the work across the province. Today, under Pastor Samuel Yadiaya, the church has eleven centres and more than 4,500 believers.`),
  },
  "ecsd-2021": {
    type: "article", publie: true, epingle: false, date: "2021-12-20", auteur: "Église à Ngaoundéré", image: "/photos/jeunesse-evangelisation.jpg",
    titre: "ECSD-MNE de Ngaoundéré 2021 : 1 024 convertis", titre_en: "ECSD-MNE Ngaoundéré 2021: 1,024 converts",
    resume: "81 participants venus de 24 localités, 2 084 personnes touchées par l'Évangile et 75 candidats missionnaires.",
    resume_en: "81 participants from 24 localities, 2,084 people reached with the Gospel and 75 missionary candidates.",
    contenu: P(`En 2021, Ngaoundéré a accueilli une session de l'ECSD-MNE avec 81 participants venus de 24 localités de l'Adamaoua et des régions voisines, de Baoussi et Vogzom jusqu'à Touboro et Ndom-Bénoué.

      Pendant la session, 2 084 personnes ont été touchées par l'Évangile et 1 024 se sont converties. 1 602 traités ont été distribués et 131 maisons se sont ouvertes. Le Seigneur a donné 19 baptêmes dans l'eau et 10 baptêmes dans le Saint-Esprit ; 409 personnes ont pris part au service commun.

      La session a suscité 75 candidats missionnaires, venus de 3 provinces spirituelles et de 2 nations spirituelles.`),
    contenu_en: P(`In 2021 Ngaoundéré hosted an ECSD-MNE session with 81 participants from 24 localities. 2,084 people were reached with the Gospel and 1,024 were converted; 1,602 tracts were distributed and 131 homes opened. There were 19 water baptisms and 10 baptisms in the Holy Spirit, and 75 missionary candidates came forward.`),
  },
  "traversee-2026": {
    type: "annonce", publie: true, epingle: true, date: "2026-12-15", expire: "2027-01-01", auteur: "Secrétariat", image: "",
    titre: "Traversée 2026 : le 31 décembre à 19 h au hall de Haut-Plateau", titre_en: "Crossover 2026: 31 December, 7 pm, Haut-Plateau hall",
    resume: "Toute l'église se rassemble pour une veillée d'action de grâces et entrer en 2027 dans la présence du Seigneur.",
    resume_en: "The whole church gathers for a thanksgiving night to enter 2027 in the Lord's presence.",
    contenu: P(`Le 31 décembre 2026, à partir de 19 h, l'Église à Ngaoundéré se rassemble au hall du Centre chrétien de Haut-Plateau pour la Traversée : une cérémonie d'action de grâces pour tout ce que le Seigneur a fait en 2026.

      Tous les centres de la ville et les frères et sœurs des localités sont invités.`),
    contenu_en: P(`On 31 December 2026 from 7 pm, the Ngaoundéré church gathers at the Haut-Plateau Christian Centre hall for the Crossover: a thanksgiving service for all the Lord has done in 2026. All centres and the believers of the localities are invited.`),
  },
  "bilan-2025": {
    type: "article", publie: true, epingle: true, date: "2026-01-04", auteur: "Église à Ngaoundéré", image: "/photos/2025-10-culte.jpg",
    titre: "La main du Seigneur dans l'Église à Ngaoundéré en 2025", titre_en: "The hand of the Lord on the Ngaoundéré church in 2025",
    resume: "Croisades, camps, envois missionnaires et plus de six mille participants : retour sur une année de grâce.",
    resume_en: "Crusades, camps, missionaries sent and over six thousand participants: looking back on a year of grace.",
    contenu: P(`L'année 2025 a commencé par le festival et le grand rassemblement au hall de Haut-Plateau. En février, sept frères et sœurs de Baladji, Gada-Mabanga, Haut-Plateau et Marza ont été envoyés aux sessions de 21 et 42 jours de l'ECSD, pendant que la semaine de la jeunesse mobilisait les jeunes pour l'évangélisation de masse.

      En mars, des frères sont partis en mission en Côte d'Ivoire ; ils ont été accueillis en mai au hall de Haut-Plateau, avant la croisade de brisement des liens. En avril, le camp provincial des jeunes a réuni 303 participants de 18 localités : 178 conversions, 55 délivrances, 61 guérisons et 72 baptêmes dans le Saint-Esprit.

      L'été a été marqué par la retraite des dirigeants aînés et des missionnaires (26–29 juin), le Camp de la Fondation, le Camp des Leaders, l'UMPJ et la ZMA. En septembre, la croisade de trois jours avec le Provincial et le ministère du frère JDW (17–21 septembre) ; en octobre, l'évangélisation de toute l'église.

      En novembre, la croisade de 40 jours du Ministère : plus de mille heures de prière investies et plus de six mille participants à Ngaoundéré et dans ses localités. L'année s'est achevée par le Jubilé du Ministère à Yaoundé (12–14 décembre) et une retraite de 26 heures.

      Tout au long de l'année : voyages du Pasteur Samuel Yadiaya dans les localités, ministères dans les centres, enseignement le mardi, intercession le mercredi, nuits de prière et sièges de 12, 24 et 72 heures. À Dieu seul soit la gloire.`),
    contenu_en: P(`2025 opened with the festival and a large gathering at the Haut-Plateau hall. In February, seven brothers and sisters were sent to the ECSD sessions while youth week mobilised young people for mass evangelism.

      In March, brothers left on mission to Côte d'Ivoire and were welcomed back in May before the crusade for the breaking of bonds. In April, the provincial youth camp gathered 303 participants from 18 localities: 178 conversions, 55 deliverances, 61 healings and 72 baptisms in the Holy Spirit.

      In November, the Ministry's 40-day crusade saw over a thousand hours of prayer and more than six thousand participants in Ngaoundéré and its localities. The year ended with the Ministry's Jubilee in Yaoundé and a 26-hour retreat. To God alone be the glory.`),
  },
  "semaine-jeunesse-2026": {
    type: "article", publie: true, epingle: false, date: "2026-02-15", auteur: "Ministère aux Jeunes et Étudiants", image: "/photos/jeunesse-feu.jpg",
    titre: "Semaine de la jeunesse 2026 : sept jours pour Christ", titre_en: "Youth week 2026: seven days for Christ",
    resume: "Du 8 au 14 février : culte de lancement, nuit de prière, conférences dans les lycées, évangélisation de masse, visite à la prison et journée sportive.",
    resume_en: "8–14 February: launch service, prayer night, school conferences, mass evangelism, prison visit and sports day.",
    contenu: P(`Dimanche 8 février, le culte de lancement a présenté les rapports des missions de la jeunesse : Maroua, Baladji, Haut-Plateau, Meiganga et Mbaka, et la retraite des jeunes du Faro-et-Déo à Tignère (56 disciples, 22 jeunes engagés à prêcher à 600 personnes par an).

      Lundi 9 février, la nuit de prière avait pour thème la responsabilité des jeunes dans l'accomplissement du but de la Méga Église de Ngaoundéré : 52 frères et sœurs de Baladji, Selbé-Darang, Haut-Plateau et Marza. « Et nous, nous continuerons à nous appliquer à la prière et au ministère de la parole » (Actes 6.4).

      Mardi et jeudi, le département School Conquest a porté l'Évangile dans les lycées et collèges ; le soir, « Autour du feu » a rassemblé les jeunes autour des témoignages et d'un échange sur la pureté.

      Mercredi 11 février, l'évangélisation de masse sur les lieux du défilé (Béka, stade Ndoumbé Omar, Lycée classique) : 100 âmes atteintes, 10 conversions et 1 100 traités distribués par 33 frères. Le soir, « Jeunesse, parlons-en » a abordé les réseaux sociaux, la pression scolaire et le partage de la foi.

      Jeudi, les jeunes ont visité la prison centrale de Ngaoundéré avec le département des œuvres de miséricorde. Samedi 14 février, la journée sportive a renforcé la communion fraternelle, et la soirée « Cœur à cœur » avec le Pasteur Baha Jacques a porté sur le choix du conjoint.`),
    contenu_en: P(`The week opened on Sunday 8 February with reports from the youth missions, including the Faro-et-Déo youth retreat in Tignère. Monday's prayer night focused on young people's role in the church's purpose.

      The School Conquest department preached in high schools and colleges, and “Around the fire” evenings gathered testimonies. Mass evangelism on 11 February reached 100 people, with 10 conversions and 1,100 tracts handed out by 33 brothers and sisters.

      The week also included a visit to Ngaoundéré central prison, a sports day for fellowship and a “Heart to heart” evening with Pastor Baha Jacques on choosing a spouse.`),
  },
  "ministere-enfants-2025": {
    type: "article", publie: true, epingle: false, date: "2026-01-10", auteur: "Ministère aux enfants", image: "/photos/enfants-haut-plateau.jpg",
    titre: "Ministère aux enfants : 1 517 enfants dans 10 centres", titre_en: "Children's ministry: 1,517 children in 10 centres",
    resume: "Journées de louange de 12 heures, retraites et camps : le bilan 2025 du ministère aux enfants de la Méga Église de Ngaoundéré.",
    resume_en: "12-hour praise days, retreats and camps: the 2025 report of the Ngaoundéré children's ministry.",
    contenu: P(`En 2025, le ministère aux enfants a travaillé dans les 10 centres de la ville : Haut-Plateau, Baladji, Wakwa, Marza, Setuba, Selbé-Darang, Nord Cifan, Béka, Gada et Youkou.

      Le 15 mars, une journée de louange de 12 heures a réuni près de 130 enfants et plus de 15 ministres ; le 12 juillet, une deuxième journée en a réuni près de 70. Le 23 septembre, plus de 80 enfants ont vécu une retraite. Plusieurs parents ont témoigné de l'impact de ces sièges et retraites sur leurs enfants.

      Chaque centre a organisé sa propre journée de louange et sa retraite, en reprenant les messages du camp des agneaux. Une délégation de 18 enfants a participé à l'UMPJ des moins de 14 ans à Koumé, puis 25 enfants au camp des agneaux de juillet. Au camp biblique d'avril à Ngaoundéré, plus de 40 % de l'auditoire avait entre 1 et 14 ans.

      Les ministres ont tenu quatre nuits de prière, suivi la session de l'ECSD pour parents et ministres, et terminé l'année par leur retraite de décembre.

      En chiffres : 47 ministres, 1 517 enfants, dont 457 réguliers, et 36 groupes de proximité. « À Dieu seul soit la gloire pour les merveilles accomplies dans le ministère aux enfants. »`),
    contenu_en: P(`In 2025 the children's ministry served all 10 city centres. Two 12-hour praise days gathered about 130 and 70 children, and a September retreat welcomed over 80. Each centre held its own praise day and retreat.

      Children also took part in the UMPJ in Koumé and the July lamb camp. The ministry counts 47 ministers, 1,517 children (457 regular) and 36 neighbourhood groups. To God alone be the glory.`),
  },
  "camp-provincial-2025": {
    type: "article", publie: true, epingle: false, date: "2025-04-30", auteur: "Église à Ngaoundéré", image: "/photos/2025-04-camp-biblique.jpg",
    titre: "Camp provincial des jeunes : 178 conversions", titre_en: "Provincial youth camp: 178 conversions",
    resume: "303 participants de 18 localités autour du Pasteur Séverin Lontsi.",
    resume_en: "303 participants from 18 localities with Pastor Séverin Lontsi.",
    contenu: P(`En avril 2025, Ngaoundéré a accueilli le camp provincial des jeunes de l'Adamaoua, avec pour orateur principal le Pasteur Séverin Lontsi.

      18 localités étaient représentées, pour 303 participants. Le Seigneur a donné 178 conversions, 55 délivrances, 61 guérisons et 72 baptêmes dans le Saint-Esprit.`),
    contenu_en: P(`In April 2025, Ngaoundéré hosted the Adamawa provincial youth camp with Pastor Séverin Lontsi as main speaker: 303 participants from 18 localities, 178 conversions, 55 deliverances, 61 healings and 72 baptisms in the Holy Spirit.`),
  },
  "fardeaux-camps": {
    type: "annonce", publie: true, epingle: false, date: "2026-04-15", auteur: "Ministère aux Jeunes et Étudiants", image: "/photos/jeunesse-evangelisation.jpg",
    titre: "Après le camp : nos fardeaux et engagements", titre_en: "After the camp: our burdens and commitments",
    resume: "Suivi des camps dans les localités, but quinquennal, missionnaires et évangélisation des écoles.",
    resume_en: "Camp follow-up in the localities, the five-year goal, missionaries and school evangelism.",
    contenu: P(`Par rapport aux camps : chaque jeune du camp de Ngaoundéré 2026 rentre réunir les jeunes de sa localité pour partager ce qui s'est passé. Lire le Nouveau Testament en 24 heures. Susciter des missionnaires à court terme, temporaires et à plein temps. Évangéliser les lycées, universités et grandes écoles, en prêchant à cinq personnes pour former une assemblée dans chaque établissement. Organiser une campagne d'évangélisation le jour de son anniversaire. Jeûner pour l'accomplissement du but de la province spirituelle de l'Adamaoua et déclencher le réveil dans les localités.

      Sujet de prière quotidien : « Seigneur, crée dans mon cœur la faim et la soif de toi et de ta parole. »

      Par rapport au but quinquennal : préparer son plan pour sa localité — personnes à atteindre et à gagner, églises de maison à implanter, personnes à baptiser — avec le message de Bertoua et un compte rendu.

      Imiter le leader fondateur : dans quel domaine, et comment ?`),
    contenu_en: P(`After the camp, each young person returns to share with the youth of their locality, reads the New Testament in 24 hours, raises missionaries, evangelises schools and fasts for the goal of the spiritual province of Adamawa. Daily prayer: “Lord, create in my heart a hunger and thirst for you and your word.” Each one also plans their part in the five-year goal for their locality.`),
  },
};

/** Anciennes fiches de départ remplacées par la fiche de collecte : retirées si personne ne les a modifiées. */
const RETIRES: [string, string][] = [
  ["pasteurs", "paul-ania"], ["pasteurs", "enoh-robert"], ["pasteurs", "alphonse-gada"], ["pasteurs", "konai"],
  ["centres", "repyanga"], ["departements", "intercession"], ["programme", "intercession-mercredi"],
];

/** Écrit chaque document s'il n'existe pas, ou s'il n'a jamais été modifié dans la gestion (champ « maj »). */
export async function importerContenu() {
  const db = fbDb();
  const t = nowIso();
  const groups: [string, Docs][] = [
    ["pasteurs", PASTEURS], ["centres", CENTRES], ["programme", PROGRAMME],
    ["departements", DEPARTEMENTS], ["localites", LOCALITES], ["articles", ARTICLES],
  ];
  let ecrits = 0, gardes = 0;
  const batch = writeBatch(db);
  for (const [col, docs] of groups) {
    for (const [id, data] of Object.entries(docs)) {
      const ref = doc(db, col, id);
      const snap = await getDoc(ref);
      if (snap.exists() && snap.data().maj) { gardes++; continue; }
      batch.set(ref, { ...(snap.exists() ? snap.data() : {}), ...data, exemple: false, cree: snap.exists() ? snap.data().cree ?? t : t });
      ecrits++;
    }
  }
  for (const [col, id] of RETIRES) {
    const snap = await getDoc(doc(db, col, id));
    if (snap.exists() && !snap.data().maj) batch.delete(snap.ref);
  }
  // Coordonnées et présentation : complétées tant qu'elles n'ont pas été modifiées à la main.
  for (const [id, data] of [["site", CONFIG], ["vision", VISION]] as const) {
    const ref = doc(db, "config", id);
    const snap = await getDoc(ref);
    if (!snap.exists() || !snap.data().maj) { batch.set(ref, data, { merge: true }); ecrits++; } else gardes++;
  }
  // Les activités d'exemple installées au départ sont remplacées par le programme réel.
  const ex = await getDocs(query(collection(db, "programme"), where("exemple", "==", true)));
  ex.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  return { ecrits, gardes, exemplesRetires: ex.size };
}

/** Ancien nom conservé pour la page de gestion. */
export const initialiserDonnees = importerContenu;
