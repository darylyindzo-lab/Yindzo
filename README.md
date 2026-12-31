# Yindzo

Prototype responsive d’une application de mise en relation pour la location de logements. La recherche est placée dans l’en-tête ; les fiches de logement et le formulaire de dépôt s’ouvrent en pages dédiées. Le formulaire propose les types Maison, Appartement et Local, le nombre de chambres et le pays de l’annonce. Les annonces du pays prioritaire apparaissent d’abord ; les autres restent consultables et la recherche porte sur les villes et les pays en français comme en anglais. Le pays d’un compte est déduit de l’indicatif téléphonique à la connexion, et les visiteurs peuvent choisir un pays prioritaire mémorisé. Les loyers et commissions sont affichés dans la monnaie locale de chaque pays. Les seuils de commission sont convertis depuis la référence de 8 000 XOF fixes sous 35 000 XOF, puis un quart du loyer ; ils sont répartis à 3/4 pour l’annonceur et à 1/4 pour Yindzo. L’icône de profil ouvre « Mon espace », qui regroupe annonces, demandes et préférences de notifications. Le logo reprend l’image fournie, et le fond blanc utilise un motif géométrique discret, original et inspiré des textiles angolais.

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

## Préparation du paiement mobile

Le parcours de paiement est préparé mais aucun paiement réel n’est activé : aucun numéro mobile n’est collecté et aucun débit ne peut être lancé tant qu’un prestataire compatible avec les pays ciblés n’a pas été choisi et configuré. La migration `supabase/migrations/20261231150000_prepare_payment_reservations.sql` prépare le verrouillage transactionnel d’une annonce, le délai de paiement de 15 minutes, l’état « Réservée » et les deux crédits de remplacement en cas de désistement après paiement. Elle doit être appliquée au projet Supabase avant d’intégrer le prestataire.

Le parcours prévu ne prélèvera que la part de Yindzo ; la part de l’annonceur restera due séparément. À l’activation, utiliser une messagerie privée intégrée pour la prise de contact, et faire confirmer les paiements exclusivement par un webhook serveur vérifié du prestataire. Ne jamais collecter ni stocker le code PIN ou le code secret Mobile Money dans l’application.

## Informations légales

Une page bilingue « Mentions légales et confidentialité » est accessible depuis le pied de page et **Mon espace → Paramètres**. Son contenu est provisoire : avant un lancement commercial, compléter le pays et l’adresse de l’éditeur, son statut et son immatriculation, les coordonnées de l’hébergeur, la région Supabase, les durées de conservation et les conditions applicables dans chaque pays ciblé.

## Connexion Supabase (comptes et annonces)

1. Copier `.env.example` vers `.env.local` et y renseigner l’URL du projet ainsi que sa clé publique `anon`/`publishable`. Ne jamais mettre une clé `service_role` dans l’application.
2. Dans Supabase Auth, activer le fournisseur Phone, désactiver la confirmation du téléphone pour créer la session immédiatement sans code SMS, et autoriser les mots de passe d’au moins 8 caractères.
3. Exécuter `supabase/migrations/20261219223000_create_listings.sql` dans le SQL Editor Supabase si ce n’est pas déjà fait. Elle crée `public.listings`, configure les règles RLS et le bucket public `listing-images`.
4. Exécuter ensuite `supabase/migrations/20261220003000_listing_interest_requests.sql`. Elle ajoute les réponses de disponibilité, crée `public.listing_interests`, applique les règles RLS et active les mises à jour en temps réel.
5. Exécuter ensuite `supabase/migrations/20261222010000_listing_multiple_images.sql`. Elle ajoute la prise en charge de 12 photos par annonce et conserve les images des annonces existantes.
6. Exécuter ensuite `supabase/migrations/20261224010000_listing_country.sql`. Elle ajoute le pays des annonces et classe les anciennes annonces dans le pays par défaut, la Côte d’Ivoire.
7. Exécuter enfin `supabase/migrations/20261224140000_classify_pointe_noire_listings.sql`. Elle reclasse au Congo-Brazzaville les annonces historiques dont le titre ou le quartier mentionne Pointe-Noire.
8. Exécuter `supabase/migrations/20261231150000_prepare_payment_reservations.sql` si ce n’est pas déjà fait. Elle prépare le verrouillage des annonces pendant le futur paiement.
9. Exécuter `supabase/migrations/20261231160000_profile_photos.sql`. Elle crée le stockage public des photos de profil, limité aux images du dossier de leur propriétaire, et synchronise ces photos avec ses annonces.
10. Relancer le serveur de développement. Les visiteurs peuvent consulter les annonces ; après inscription ou connexion, ils peuvent publier et envoyer une demande préremplie pour une annonce. L’annonceur répond « OUI » ou « NON » dans « Mon espace ». Jusqu’à 12 photos JPG, PNG ou WebP de 5 Mo maximum chacune sont envoyées dans Supabase Storage. Une photo de profil choisie est publique et apparaît sur les annonces de son propriétaire.

La lecture publique est protégée par RLS ; chaque utilisateur connecté ne peut créer, modifier ou supprimer que ses propres annonces. Sans variables Supabase, l’application conserve ses annonces de démonstration.

## Limites actuelles

- Sans configuration Supabase, les annonces de démonstration restent en mémoire pendant la session. Avec Supabase configuré, les annonces publiées sont chargées depuis la base.
- Les demandes d’intérêt sont enregistrées dans Supabase et les réponses de disponibilité apparaissent sur la fiche du logement. Les préférences de notifications restent temporaires.
- Le choix de désactiver la confirmation du téléphone signifie que les numéros ne sont pas vérifiés par SMS. Pour un lancement public, activer une vérification par code SMS et configurer un fournisseur adapté réduit les faux comptes et les abus.
- Le contrôle des numéros commençant par 04, 05 ou 06 est effectué dans le navigateur. Une validation serveur est nécessaire avant une mise en production.
- Les photos de démonstration sont chargées depuis Unsplash.
- Les montants de seuil sont convertis depuis le XOF par les taux de référence [ExchangeRate-API](https://www.exchangerate-api.com/) du 24 décembre 2026 (base EUR, parité XOF/XAF à 655,957 par euro). Un ajustement PPA compare le niveau des prix de consommation du pays à celui de la République du Congo : il s’applique seulement si l’indice dépasse la référence de plus de 5 %, les autres pays gardent la conversion au taux de change. Les ratios proviennent des indicateurs 2024 de la [Banque mondiale](https://api.worldbank.org/v2/country/all/indicator/PA.NUS.PRVT.PP?format=json&date=2024) (facteur PPA de consommation divisé par le [taux de change officiel](https://api.worldbank.org/v2/country/all/indicator/PA.NUS.FCRF?format=json&date=2024)) ; pour les pays recevant un ajustement sans données comparables en 2024, le dernier millésime commun disponible est utilisé (RDC et Soudan du Sud : 2021 ; Soudan : 2022). Les montants sont arrondis à l’unité locale. Ces références sont statiques et doivent être actualisées périodiquement ; l’équivalence de prix ne remplace pas une validation des seuils et de la réglementation de chaque pays.

Avant le lancement, ajouter notamment la vérification des numéros de téléphone, des notifications push/email et le traitement des paiements.
