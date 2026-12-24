# Yindzo

Prototype responsive d’une application de mise en relation pour la location de logements. La recherche est placée dans l’en-tête ; les fiches de logement et le formulaire de dépôt s’ouvrent en pages dédiées. Le formulaire propose les types Maison, Appartement et Local, ainsi que le nombre de chambres. Les personnes en recherche peuvent filtrer les biens, consulter le coût d’entrée calculé automatiquement et signaler leur intérêt sans envoyer de message direct. La commission est fixée à 8 000 FCFA pour un loyer mensuel inférieur à 35 000 FCFA, et à un quart du loyer à partir de 35 000 FCFA. Elle est répartie à 3/4 pour l’annonceur et à 1/4 pour Yindzo. L’icône de profil ouvre « Mon espace », qui regroupe annonces, demandes et préférences de notifications. Le logo reprend l’image fournie, et le fond blanc utilise un motif géométrique discret, original et inspiré des textiles angolais.

## Lancer le prototype

```sh
npm install
npm run dev
```

Vérifications disponibles :

```sh
npm run build
npm run lint
```

## Déploiement GitHub Pages

Le dépôt associé est `https://github.com/darylyindzo-lab/Yindzo`. Le workflow `.github/workflows/deploy.yml` publie la branche `main` sur `https://darylyindzo-lab.github.io/Yindzo/`. Il utilise l’URL Supabase et la clé publishable publique pour construire le client. Cette clé est destinée à être exposée dans l’application ; ne jamais y mettre une clé `service_role`.

Dans les paramètres du dépôt, choisir **Settings → Pages → Build and deployment → GitHub Actions**.

## Informations légales

Une page bilingue « Mentions légales et confidentialité » est accessible depuis le pied de page et **Mon espace → Paramètres**. Son contenu est provisoire : avant un lancement commercial, compléter le pays et l’adresse de l’éditeur, son statut et son immatriculation, les coordonnées de l’hébergeur, la région Supabase, les durées de conservation et les conditions applicables dans chaque pays ciblé.

## Connexion Supabase (comptes et annonces)

1. Copier `.env.example` vers `.env.local` et y renseigner l’URL du projet ainsi que sa clé publique `anon`/`publishable`. Ne jamais mettre une clé `service_role` dans l’application.
2. Dans Supabase Auth, activer le fournisseur Phone, désactiver la confirmation du téléphone pour créer la session immédiatement sans code SMS, et autoriser les mots de passe d’au moins 8 caractères.
3. Exécuter `supabase/migrations/20261219223000_create_listings.sql` dans le SQL Editor Supabase si ce n’est pas déjà fait. Elle crée `public.listings`, configure les règles RLS et le bucket public `listing-images`.
4. Exécuter ensuite `supabase/migrations/20261220003000_listing_interest_requests.sql`. Elle ajoute les réponses de disponibilité, crée `public.listing_interests`, applique les règles RLS et active les mises à jour en temps réel.
5. Exécuter enfin `supabase/migrations/20261222010000_listing_multiple_images.sql`. Elle ajoute la prise en charge de 12 photos par annonce et conserve les images des annonces existantes.
6. Relancer le serveur de développement. Les visiteurs peuvent consulter les annonces ; après inscription ou connexion, ils peuvent publier et envoyer une demande préremplie pour une annonce. L’annonceur répond « OUI » ou « NON » dans « Mon espace ». Jusqu’à 12 photos JPG, PNG ou WebP de 5 Mo maximum chacune sont envoyées dans Supabase Storage.

La lecture publique est protégée par RLS ; chaque utilisateur connecté ne peut créer, modifier ou supprimer que ses propres annonces. Sans variables Supabase, l’application conserve ses annonces de démonstration.

## Limites actuelles

- Sans configuration Supabase, les annonces de démonstration restent en mémoire pendant la session. Avec Supabase configuré, les annonces publiées sont chargées depuis la base.
- Les demandes d’intérêt sont enregistrées dans Supabase et les réponses de disponibilité apparaissent sur la fiche du logement. Les préférences de notifications restent temporaires.
- Le choix de désactiver la confirmation du téléphone signifie que les numéros ne sont pas vérifiés par SMS. Pour un lancement public, activer une vérification par code SMS et configurer un fournisseur adapté réduit les faux comptes et les abus.
- Le contrôle des numéros commençant par 04, 05 ou 06 est effectué dans le navigateur. Une validation serveur est nécessaire avant une mise en production.
- Les photos de démonstration sont chargées depuis Unsplash.

Avant le lancement, ajouter notamment la vérification des numéros de téléphone, des notifications push/email et le traitement des paiements.
