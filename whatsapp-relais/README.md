# Relais WhatsApp — CMCI Ngaoundéré

Petit service qui relie le numéro WhatsApp de l'église au site, par QR code (comme WhatsApp Web).
La gestion du site (Messages WhatsApp) prépare les envois ; le relais les envoie avec des précautions :
pauses aléatoires de 20 à 45 s, pause de 4 à 8 min toutes les 15 personnes, 150 messages par jour
et 40 par heure au plus, envois entre 7 h et 21 h, « en train d'écrire… », vérification que le numéro
a WhatsApp, arrêt après 5 échecs de suite.

Avertissement : WhatsApp n'autorise officiellement l'envoi automatique que par son API Business.
Ce relais réduit le risque de blocage mais ne l'annule pas. Écrivez seulement à des personnes qui
connaissent l'église, et préférez un numéro ancien et actif.

## Hébergement (Render, offre gratuite)

- Nouveau service web depuis le dépôt GitHub, dossier racine `whatsapp-relais`.
- Construction : `npm install` ; démarrage : `npm start`.
- Variables : `RELAIS_SECRET` (même valeur que sur Vercel) et `FIREBASE_SERVICE_ACCOUNT`
  (clé du compte de service Firebase : la session WhatsApp et la file d'envoi sont gardées dans Firestore,
  ce qui permet au service gratuit de s'endormir puis de reprendre sans rescanner).
- Sur Vercel : `RELAIS_URL` = adresse du service (ex. https://cmci-whatsapp.onrender.com) et `RELAIS_SECRET`.

Sans `FIREBASE_SERVICE_ACCOUNT`, la session est gardée sur le disque (`./session`) : utile pour un
ordinateur du bureau allumé en permanence (`npm install` puis `npm start`).
