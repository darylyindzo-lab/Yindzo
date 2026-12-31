import { useState } from 'react'

type LegalLanguage = 'fr' | 'en'

const legalCopy = {
  fr: {
    back: 'Retour à Yindzo',
    eyebrow: 'INFORMATIONS LÉGALES',
    title: 'Mentions légales et confidentialité',
    provisional:
      'Document provisoire. L’adresse de l’éditeur, son pays et son statut juridique, la région Supabase, les durées de conservation et les règles applicables dans chaque pays restent à confirmer avant un lancement commercial.',
    notice: 'Mentions légales',
    noticeSections: [
      {
        title: 'Éditeur',
        paragraphs: [
          'Yindzo est édité par Antonio Brando Daryl.',
          'Adresse postale, pays d’établissement, statut juridique et numéro d’immatriculation : à compléter. Responsable de publication : à confirmer.',
        ],
      },
      {
        title: 'Hébergement et prestataires',
        paragraphs: [
          'Le site est publié avec GitHub Pages (GitHub, Inc.). Les coordonnées légales détaillées de l’hébergeur sont à vérifier.',
          'Les comptes, annonces, demandes d’intérêt et photos sont gérés par Supabase. La région d’hébergement du projet et les informations contractuelles du prestataire sont à confirmer.',
        ],
      },
      {
        title: 'Service',
        paragraphs: [
          'Yindzo permet de consulter et publier des annonces de logement et d’envoyer des demandes d’intérêt. Les utilisateurs restent responsables de l’exactitude et de la légalité de leurs annonces. L’application ne traite actuellement aucun paiement en ligne ; les montants affichés ne constituent pas une transaction.',
        ],
      },
    ],
    privacy: 'Politique de confidentialité',
    privacySections: [
      {
        title: 'Données traitées et finalités',
        paragraphs: [
          'Lors de la création d’un compte, Yindzo utilise le prénom et le numéro de téléphone fournis. Le mot de passe est saisi auprès de Supabase Auth pour l’authentification.',
          'Si tu ajoutes une photo de profil, son fichier est stocké par Supabase Storage et son chemin est associé à ton compte et à tes annonces.',
          'Les annonces peuvent contenir un titre, un quartier, un pays, un type de logement, un nombre de chambres, un loyer, une description et jusqu’à 12 photos. Les demandes d’intérêt associent l’annonce concernée aux comptes participants, à leur prénom, au statut de la demande et à ses dates.',
          'Ces données servent à gérer les comptes, publier et consulter les annonces, transmettre les demandes d’intérêt et afficher les réponses de disponibilité.',
        ],
      },
      {
        title: 'Visibilité et destinataires',
        paragraphs: [
          'Les annonces publiées, le prénom affiché de l’annonceur, les photos des logements et toute photo de profil choisie sont accessibles publiquement. Les photos de profil peuvent aussi apparaître dans les avatars de l’accueil. Les demandes d’intérêt sont réservées à la personne qui les a envoyées et à l’annonceur concerné.',
          'Les données nécessaires au fonctionnement sont traitées par GitHub Pages et Supabase. Les polices Google Fonts et certaines images Unsplash sont chargées depuis leurs services respectifs, qui peuvent recevoir des données techniques de connexion.',
        ],
      },
      {
        title: 'Transferts, conservation et droits',
        paragraphs: [
          'Les pays de stockage et les éventuels transferts internationaux dépendent de la région du projet Supabase, encore à confirmer. Les durées de conservation détaillées et la procédure de suppression du compte restent à définir.',
          'Pour demander l’accès, la rectification ou la suppression de données, écris à l’adresse de contact ci-dessous. Les droits et recours applicables dépendent notamment du pays concerné.',
        ],
      },
    ],
    contact: 'Contact',
    contactText: 'Pour toute question au sujet de ces informations ou de tes données :',
    email: 'darylyindzo@gmail.com',
    version: 'Version provisoire — 24 décembre 2026',
    language: 'Langue',
    french: 'Français',
    english: 'English',
  },
  en: {
    back: 'Back to Yindzo',
    eyebrow: 'LEGAL INFORMATION',
    title: 'Legal notice and privacy',
    provisional:
      'Provisional document. The publisher’s address, country and legal status, Supabase region, retention periods, and the rules applicable in each country must be confirmed before commercial launch.',
    notice: 'Legal notice',
    noticeSections: [
      {
        title: 'Publisher',
        paragraphs: [
          'Yindzo is operated by Antonio Brando Daryl.',
          'Postal address, country of establishment, legal status and registration number: to be completed. Publication manager: to be confirmed.',
        ],
      },
      {
        title: 'Hosting and service providers',
        paragraphs: [
          'The website is published using GitHub Pages (GitHub, Inc.). The host’s detailed legal contact information remains to be verified.',
          'Accounts, listings, interest requests and photos are managed by Supabase. The project hosting region and provider contract details must be confirmed.',
        ],
      },
      {
        title: 'Service',
        paragraphs: [
          'Yindzo lets users browse and publish housing listings and send interest requests. Users remain responsible for the accuracy and lawfulness of their listings. The app does not currently process online payments; displayed amounts are not a transaction.',
        ],
      },
    ],
    privacy: 'Privacy policy',
    privacySections: [
      {
        title: 'Data processed and purposes',
        paragraphs: [
          'When an account is created, Yindzo uses the first name and phone number provided. The password is submitted to Supabase Auth for authentication.',
          'If you add a profile photo, its file is stored by Supabase Storage and its path is associated with your account and listings.',
          'Listings may include a title, neighbourhood, country, property type, bedroom count, rent, description and up to 12 photos. Interest requests associate the listing with the participating accounts, their first names, request status and timestamps.',
          'This data is used to manage accounts, publish and browse listings, deliver interest requests and display availability responses.',
        ],
      },
      {
        title: 'Visibility and recipients',
        paragraphs: [
          'Published listings, the publisher’s displayed first name, housing photos and any chosen profile photo are publicly accessible. Profile photos may also appear in the homepage avatars. Interest requests are limited to the person who sent them and the relevant listing publisher.',
          'Data needed to operate the service is processed by GitHub Pages and Supabase. Google Fonts and some Unsplash images are loaded from their respective services, which may receive technical connection data.',
        ],
      },
      {
        title: 'Transfers, retention and rights',
        paragraphs: [
          'Storage locations and any international transfers depend on the Supabase project region, which is yet to be confirmed. Detailed retention periods and the account deletion process also remain to be defined.',
          'To request access to, correction of, or deletion of your data, contact the email below. Applicable rights and remedies depend, among other things, on the country concerned.',
        ],
      },
    ],
    contact: 'Contact',
    contactText: 'For questions about this information or your data:',
    email: 'darylyindzo@gmail.com',
    version: 'Provisional version — 24 December 2026',
    language: 'Language',
    french: 'Français',
    english: 'English',
  },
} as const

type LegalSection = {
  title: string
  paragraphs: readonly string[]
}

function LegalSections({ sections }: { sections: readonly LegalSection[] }) {
  return (
    <div className="legal-section-list">
      {sections.map((section) => (
        <section className="legal-card" key={section.title}>
          <h3>{section.title}</h3>
          {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </section>
      ))}
    </div>
  )
}

export default function LegalPage({ onBack }: { onBack: () => void }) {
  const [language, setLanguage] = useState<LegalLanguage>('fr')
  const copy = legalCopy[language]

  return (
    <section className="legal-page">
      <button className="back-link" onClick={onBack}>
        <span aria-hidden="true">←</span> {copy.back}
      </button>
      <div className="legal-page-heading">
        <div>
          <span className="section-kicker">{copy.eyebrow}</span>
          <h1>{copy.title}</h1>
        </div>
        <div className="legal-language-switch" role="group" aria-label={copy.language}>
          <button
            type="button"
            className={language === 'fr' ? 'selected' : ''}
            aria-pressed={language === 'fr'}
            onClick={() => setLanguage('fr')}
          >
            {copy.french}
          </button>
          <button
            type="button"
            className={language === 'en' ? 'selected' : ''}
            aria-pressed={language === 'en'}
            onClick={() => setLanguage('en')}
          >
            {copy.english}
          </button>
        </div>
      </div>

      <p className="legal-provisional" role="note">{copy.provisional}</p>

      <section className="legal-document" aria-labelledby="legal-notice-title">
        <h2 id="legal-notice-title">{copy.notice}</h2>
        <LegalSections sections={copy.noticeSections} />
      </section>

      <section className="legal-document" aria-labelledby="privacy-policy-title">
        <h2 id="privacy-policy-title">{copy.privacy}</h2>
        <LegalSections sections={copy.privacySections} />
      </section>

      <section className="legal-contact">
        <h2>{copy.contact}</h2>
        <p>{copy.contactText}</p>
        <a href={`mailto:${copy.email}`}>{copy.email}</a>
      </section>
      <p className="legal-version">{copy.version}</p>
    </section>
  )
}
