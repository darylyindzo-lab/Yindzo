import { useState } from 'react'

type LegalLanguage = 'fr' | 'en'

const legalCopy = {
  fr: {
    back: 'Retour à Yindzo',
    eyebrow: 'INFORMATIONS LÉGALES',
    title: 'Mentions légales et confidentialité',
    provisional:
      'Document légal informatif. Les coordonnées ci-dessous présentent les responsables, l’hébergement et les principales règles de traitement des données de Yindzo.',
    notice: 'Mentions légales',
    noticeSections: [
      {
        title: 'Éditeur',
        paragraphs: [
          'L’application et le site Yindzo sont édités à titre personnel par ANTONIO Brando Daryl, résidant à Pointe-Noire, Rép du Congo.',
          'Responsable de la publication : ANTONIO Brando Daryl.',
          'Contact : darylantonio99@gmail.com.',
          'Statut juridique et numéro d’immatriculation : à compléter.',
        ],
      },
      {
        title: 'Hébergement et prestataires',
        paragraphs: [
          'L’interface web est hébergée par GitHub, Inc., société de droit américain située au 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, États-Unis.',
          'L’infrastructure backend est assurée par Supabase Pte. Ltd., 65 Shulia Street 38-02/03, OCBC Centre, Singapour 049513, et Supabase, Inc., 3500 S. Dupont Highway, Dover, DE 19901, États-Unis.',
          'Les serveurs contenant les données utilisateurs — comptes, annonces, demandes d’intérêt et photos — sont situés en Europe centrale, dans la région Zurich, Suisse (eu-central-2).',
        ],
      },
      {
        title: 'Données, protection et conservation',
        paragraphs: [
          'Cette localisation couvre notamment les utilisateurs d’Afrique centrale et d’Afrique de l’Ouest dans un environnement sécurisé relevant de cette zone géographique et du cadre réglementaire applicable.',
          'Le traitement des données respecte les principes de confidentialité et de sécurité prévus par les législations nationales applicables, notamment la loi n°29-2019 du 10 octobre 2019 portant sur la protection des données à caractère personnel en République du Congo, l’acte additionnel A/SA.1/01/10 de la CEDEAO pour l’Afrique de l’Ouest, ainsi que les standards européens liés à l’hébergement suisse.',
          'Les données sont conservées tant que le compte reste actif. En cas de suppression du compte ou d’une annonce, la suppression définitive des données concernées dans la base de données intervient dans un délai de 24 heures.',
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
          'Les données sont principalement traitées et stockées dans la région Supabase eu-central-2, en Suisse. Tout autre traitement ou transfert est limité à ce qui est nécessaire au fonctionnement du service et aux prestataires concernés.',
          'Les données restent conservées pendant toute la durée d’activité du compte. La suppression du compte ou d’une annonce entraîne la suppression définitive des données concernées sous 24 heures.',
          'Pour demander l’accès, la rectification ou la suppression de données, écris à l’adresse de contact ci-dessous. Les droits et recours applicables dépendent notamment du pays concerné.',
        ],
      },
    ],
    contact: 'Contact',
    contactText: 'Pour toute question au sujet de ces informations ou de tes données :',
    email: 'darylantonio99@gmail.com',
    version: 'Version — 2 janvier 2027',
    language: 'Langue',
    french: 'Français',
    english: 'English',
  },
  en: {
    back: 'Back to Yindzo',
    eyebrow: 'LEGAL INFORMATION',
    title: 'Legal notice and privacy',
    provisional:
      'Informational legal document. The details below present Yindzo’s responsible parties, hosting and main data processing rules.',
    notice: 'Legal notice',
    noticeSections: [
      {
        title: 'Publisher',
        paragraphs: [
          'The Yindzo application and website are personally published by ANTONIO Brando Daryl, resident in Pointe-Noire, Republic of Congo.',
          'Publication manager: ANTONIO Brando Daryl.',
          'Contact: darylantonio99@gmail.com.',
          'Legal status and registration number: to be completed.',
        ],
      },
      {
        title: 'Hosting and service providers',
        paragraphs: [
          'The web interface is hosted by GitHub, Inc., a company incorporated under United States law at 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, United States.',
          'The backend infrastructure is provided by Supabase Pte. Ltd., 65 Shulia Street 38-02/03, OCBC Centre, Singapore 049513, and Supabase, Inc., 3500 S. Dupont Highway, Dover, DE 19901, United States.',
          'Servers containing user data — accounts, listings, interest requests and photos — are located in Central Europe, in the Zurich, Switzerland region (eu-central-2).',
        ],
      },
      {
        title: 'Data protection and retention',
        paragraphs: [
          'This location covers users in Central and West Africa within a secure environment governed by the applicable geographic and regulatory framework.',
          'Data processing follows the confidentiality and security principles required by applicable national laws, including Law No. 29-2019 of 10 October 2019 on personal data protection in the Republic of Congo, ECOWAS Supplementary Act A/SA.1/01/10 for West Africa, and European standards applicable to Swiss hosting.',
          'Data is retained while the account remains active. When an account or listing is deleted, permanent deletion of the relevant data from the database occurs within 24 hours.',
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
          'Data is primarily processed and stored in the Supabase eu-central-2 region in Switzerland. Any additional processing or transfer is limited to what is necessary to operate the service and the providers involved.',
          'Data is retained for as long as the account remains active. Deleting an account or listing triggers permanent deletion of the relevant data within 24 hours.',
          'To request access to, correction of, or deletion of your data, contact the email below. Applicable rights and remedies depend, among other things, on the country concerned.',
        ],
      },
    ],
    contact: 'Contact',
    contactText: 'For questions about this information or your data:',
    email: 'darylantonio99@gmail.com',
    version: 'Version — 2 January 2027',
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
