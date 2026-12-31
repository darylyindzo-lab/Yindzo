import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  createInterestRequest,
  deletePublishedListing,
  fetchInterestRequests,
  fetchMyListings,
  fetchPublishedListings,
  getProfilePhotoUrl,
  hasSupabaseSettings,
  isSupabaseConfigured,
  publishListing,
  respondToInterestRequest,
  sendPushNotificationAction,
  syncMyListingAvatar,
  supabase,
  supabaseConfigurationError,
  subscribeToListingActivity,
  type InterestRequest,
  type InterestStatus,
  type PushSubscriptionDetails,
} from './lib/supabase'
import {
  AFRICAN_COUNTRIES,
  DEFAULT_COUNTRY_CODE,
  convertXofToLocalCurrency,
  getAfricanCountry,
  getAfricanCountryCodeFromPhone,
  getCountryFeePolicy,
  getCountryCurrencyCode,
  FEE_RATE_REFERENCE_DATE,
  normalizeSearchText,
} from './lib/countries'
import { playAvailabilitySound, type AvailabilitySound } from './lib/notification-sound'
import LegalPage from './LegalPage'
import './App.css'

const logoSrc = `${import.meta.env.BASE_URL}yindzo-logo.png`
const preferredCountryStorageKey = 'yindzo-preferred-country'
const notificationSoundStorageKeys = {
  enabled: 'yindzo-availability-sound-enabled',
  sound: 'yindzo-availability-sound',
  volume: 'yindzo-availability-sound-volume',
}
const pushPreferenceStorageKeys = {
  enabled: 'yindzo-push-notifications-enabled',
  listingInterests: 'yindzo-push-listing-interests',
  requestUpdates: 'yindzo-push-request-updates',
}
const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim() ?? ''
const availabilitySounds: { value: AvailabilitySound; label: string }[] = [
  { value: 'chime', label: 'Carillon' },
  { value: 'bell', label: 'Clochette' },
  { value: 'alert', label: 'Alerte' },
]

type PropertyType = 'Maison' | 'Appartement' | 'Local'
type AppPage = 'home' | 'profile' | 'listing' | 'publish' | 'legal'
type SpaceTab = 'listings' | 'sent-requests' | 'received-requests' | 'settings'
type NotificationPreferences = {
  enabled: boolean
  listingInterests: boolean
  requestUpdates: boolean
}
type AvailabilitySoundSettings = {
  enabled: boolean
  sound: AvailabilitySound
  volume: number
}
type PushNotificationPreferences = {
  listingInterests: boolean
  requestUpdates: boolean
}

type Listing = {
  id: string
  title: string
  neighborhood: string
  type: PropertyType
  bedrooms: number
  rent: number
  description: string
  countryCode: string
  image: string
  imageUrls?: string[]
  tag: string
  ownerName: string
  ownerAvatarUrl: string | null
  availabilityStatus: 'unconfirmed' | 'available' | 'unavailable'
}

type DraftPhoto = {
  file: File
  previewUrl: string
}

const initialListings: Listing[] = [
  {
    id: '1',
    title: 'Studio lumineux et bien agencé',
    neighborhood: 'Angré, Cocody',
    type: 'Appartement',
    bedrooms: 1,
    rent: 50000,
    description:
      'Un studio propre et lumineux, proche des commerces et des transports. Cuisine séparée, salle d’eau privative et cour sécurisée. Je libère les lieux à la fin du mois.',
    countryCode: 'CI',
    image:
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=960&q=85',
    tag: 'Bon plan',
    ownerName: 'Annonceur',
    ownerAvatarUrl: null,
    availabilityStatus: 'unconfirmed',
  },
  {
    id: '2',
    title: 'Deux pièces dans une cour calme',
    neighborhood: 'Riviera 3, Cocody',
    type: 'Appartement',
    bedrooms: 2,
    rent: 85000,
    description:
      'Appartement agréable avec deux chambres, salon, cuisine et balcon. Quartier calme, accès facile aux commerces. Disponible dès le 1er du mois prochain.',
    countryCode: 'CI',
    image:
      'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=960&q=85',
    tag: 'Disponible bientôt',
    ownerName: 'Annonceur',
    ownerAvatarUrl: null,
    availabilityStatus: 'unconfirmed',
  },
  {
    id: '3',
    title: 'Maison familiale avec petite cour',
    neighborhood: 'Bingerville, Abidjan',
    type: 'Maison',
    bedrooms: 3,
    rent: 150000,
    description:
      'Maison de trois chambres et salon, avec une petite cour et un espace de stationnement. Le voisinage est tranquille et les pièces sont bien aérées.',
    countryCode: 'CI',
    image:
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=960&q=85',
    tag: 'Visite possible',
    ownerName: 'Annonceur',
    ownerAvatarUrl: null,
    availabilityStatus: 'unconfirmed',
  },
  {
    id: '4',
    title: 'Appartement moderne, très bien situé',
    neighborhood: 'Marcory Résidentiel',
    type: 'Appartement',
    bedrooms: 2,
    rent: 120000,
    description:
      'Bel appartement avec salon spacieux, deux chambres et cuisine aménagée. À proximité des transports, des écoles et des commerces.',
    countryCode: 'CI',
    image:
      'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=960&q=85',
    tag: 'Coup de cœur',
    ownerName: 'Annonceur',
    ownerAvatarUrl: null,
    availabilityStatus: 'unconfirmed',
  },
]

const propertyTypes: PropertyType[] = ['Maison', 'Appartement', 'Local']
const homeTypes = ['Tous les biens', ...propertyTypes]

function isPropertyType(value: string): value is PropertyType {
  return propertyTypes.some((type) => type === value)
}

function getListingIdFromHash(hash = window.location.hash) {
  return hash.match(/^#annonce-([a-zA-Z0-9-]+)$/)?.[1] ?? null
}

function getInitialPage(): AppPage {
  const hash = window.location.hash
  if (hash === '#mon-espace') return 'profile'
  if (hash === '#deposer') return 'publish'
  if (hash === '#mentions-legales') return 'legal'
  return getListingIdFromHash(hash) ? 'listing' : 'home'
}

function formatMoney(amount: number, countryCode: string) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: getCountryCurrencyCode(countryCode),
    currencyDisplay: 'code',
    maximumFractionDigits: 0,
  }).format(amount)
}

function getFees(rent: number, countryCode: string) {
  const { fixedFee, rentThreshold } = getCountryFeePolicy(countryCode)
  const total = rent < rentThreshold ? fixedFee : Math.round(rent / 4)
  const platform = Math.round(total / 4)
  const occupant = total - platform
  return { occupant, platform, total }
}

function PaymentPreparation({ listing }: { listing: Listing }) {
  const fees = getFees(listing.rent, listing.countryCode)
  const titleId = `payment-preparation-title-${listing.id}`

  return (
    <section className="payment-preparation" aria-labelledby={titleId}>
      <h2 id={titleId}>Prise de contact et réservation</h2>
      <p>
        Le paiement mobile n’est pas encore activé. Quand il le sera, seule la part
        de Yindzo ({formatMoney(fees.platform, listing.countryCode)}) sera réglée ici.
        La part de l’annonceur ({formatMoney(fees.occupant, listing.countryCode)})
        restera à régler séparément.
      </p>
      <button className="button button-primary interest-action" type="button" disabled>
        Réserver — paiement mobile bientôt disponible
      </button>
      <p>
        Si tu paies la part de Yindzo mais que la location n’aboutit pas, deux autres
        annonces au choix te seront proposées sans nouvelle part Yindzo ; seule la
        part de l’annonceur restera à régler.
      </p>
      <p className="payment-preparation-note">
        Aucun numéro de paiement ne t’est demandé et aucun débit n’est effectué pour
        le moment. À l’activation, une réservation temporaire empêchera deux paiements
        simultanés ; après confirmation du paiement, l’annonce sera affichée comme
        « Réservée » jusqu’à la conclusion ou au désistement.
      </p>
    </section>
  )
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase() ?? '')
    .join('') || 'Y'
}

function containsBlockedPhone(text: string) {
  return /(?:^|[^\d])(?:04|05|06)(?:[\s().-]*\d){3,}/.test(text)
}

function getInitialCountryCode() {
  const storedCountryCode = window.localStorage.getItem(preferredCountryStorageKey)
  return getAfricanCountry(storedCountryCode)?.code ?? DEFAULT_COUNTRY_CODE
}

function isAvailabilitySound(value: string | null): value is AvailabilitySound {
  return availabilitySounds.some((sound) => sound.value === value)
}

function getInitialAvailabilitySoundSettings(): AvailabilitySoundSettings {
  const storedSound = window.localStorage.getItem(notificationSoundStorageKeys.sound)
  const storedVolume = Number(window.localStorage.getItem(notificationSoundStorageKeys.volume))

  return {
    enabled: window.localStorage.getItem(notificationSoundStorageKeys.enabled) !== 'false',
    sound: isAvailabilitySound(storedSound) ? storedSound : 'chime',
    volume: Number.isFinite(storedVolume) && storedVolume >= 20 && storedVolume <= 100
      ? storedVolume
      : 80,
  }
}

function getInitialPushNotificationPreferences(): PushNotificationPreferences {
  return {
    listingInterests:
      window.localStorage.getItem(pushPreferenceStorageKeys.listingInterests) !== 'false',
    requestUpdates:
      window.localStorage.getItem(pushPreferenceStorageKeys.requestUpdates) !== 'false',
  }
}

function isWebPushSupported() {
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

function decodeVapidPublicKey(key: string) {
  const base64 = key.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
  const decoded = window.atob(padded)
  const bytes = new Uint8Array(decoded.length)
  for (let index = 0; index < decoded.length; index += 1) {
    bytes[index] = decoded.charCodeAt(index)
  }
  return bytes.buffer
}

function getPushSubscriptionDetails(
  subscription: PushSubscription,
): PushSubscriptionDetails {
  const serialized = subscription.toJSON()
  if (!serialized.endpoint || !serialized.keys?.p256dh || !serialized.keys.auth) {
    throw new Error('Le navigateur a fourni une souscription push incomplète.')
  }
  return {
    endpoint: serialized.endpoint,
    keys: {
      p256dh: serialized.keys.p256dh,
      auth: serialized.keys.auth,
    },
  }
}

function getPushServiceWorkerScope() {
  return new URL(import.meta.env.BASE_URL, window.location.origin).href
}

function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>(getInitialPage)
  const [listings, setListings] = useState(hasSupabaseSettings ? [] : initialListings)
  const [listingsLoading, setListingsLoading] = useState(isSupabaseConfigured)
  const [listingLoadError, setListingLoadError] = useState(supabaseConfigurationError)
  const [listingRefreshKey, setListingRefreshKey] = useState(0)
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured)
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const [deletingListingId, setDeletingListingId] = useState<string | null>(null)
  const [searchText, setSearchText] = useState('')
  const [selectedType, setSelectedType] = useState('Tous les biens')
  const [selectedCountryCode, setSelectedCountryCode] = useState(getInitialCountryCode)
  const [hasCountryPreference, setHasCountryPreference] = useState(
    () => window.localStorage.getItem(preferredCountryStorageKey) !== null,
  )
  const countryPreferenceSetRef = useRef(hasCountryPreference)
  const [modal, setModal] = useState<'account' | null>(null)
  const [accountMode, setAccountMode] = useState<'signup' | 'login'>('signup')
  const [userName, setUserName] = useState('')
  const [userId, setUserId] = useState<string | null>(null)
  const [profileAvatarPath, setProfileAvatarPath] = useState<string | null>(null)
  const [profilePhotoUploading, setProfilePhotoUploading] = useState(false)
  const [profilePhotoError, setProfilePhotoError] = useState('')
  const [profilePhotoFeedback, setProfilePhotoFeedback] = useState('')
  const [myListingIds, setMyListingIds] = useState<string[]>([])
  const [requestedListingIds, setRequestedListingIds] = useState<string[]>([])
  const [interestCounts, setInterestCounts] = useState<Record<string, number>>({})
  const [interestRequests, setInterestRequests] = useState<InterestRequest[]>([])
  const [interestSubmittingId, setInterestSubmittingId] = useState<string | null>(null)
  const [interestResponseId, setInterestResponseId] = useState<string | null>(null)
  const [spaceTab, setSpaceTab] = useState<SpaceTab>('listings')
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>({
    enabled: true,
    listingInterests: true,
    requestUpdates: true,
  })
  const notificationPreferencesRef = useRef(notificationPreferences)
  const [availabilitySoundSettings, setAvailabilitySoundSettings] = useState(
    getInitialAvailabilitySoundSettings,
  )
  const availabilitySoundSettingsRef = useRef(availabilitySoundSettings)
  const requestStatusesRef = useRef(new Map<string, InterestStatus>())
  const [notificationSoundError, setNotificationSoundError] = useState('')
  const [notificationSoundFeedback, setNotificationSoundFeedback] = useState('')
  const [pushNotificationsEnabled, setPushNotificationsEnabled] = useState(
    () => window.localStorage.getItem(pushPreferenceStorageKeys.enabled) === 'true',
  )
  const [pushNotificationPreferences, setPushNotificationPreferences] = useState(
    getInitialPushNotificationPreferences,
  )
  const pushNotificationPreferencesRef = useRef(pushNotificationPreferences)
  const [pushNotificationLoading, setPushNotificationLoading] = useState(false)
  const [pushNotificationError, setPushNotificationError] = useState('')
  const [pushNotificationFeedback, setPushNotificationFeedback] = useState('')
  const [formError, setFormError] = useState('')
  const [listingActionError, setListingActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [draftPhotos, setDraftPhotos] = useState<DraftPhoto[]>([])
  const draftPhotosRef = useRef<DraftPhoto[]>([])
  const previewUrlsRef = useRef(new Set<string>())
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0)
  const [draftRent, setDraftRent] = useState(0)
  const [draftCountryCode, setDraftCountryCode] = useState(selectedCountryCode)
  const [draftType, setDraftType] = useState<PropertyType>('Appartement')
  const [draftBedrooms, setDraftBedrooms] = useState(2)

  function updateNotificationPreference(key: keyof NotificationPreferences, value: boolean) {
    const nextPreferences = { ...notificationPreferencesRef.current, [key]: value }
    notificationPreferencesRef.current = nextPreferences
    setNotificationPreferences(nextPreferences)
  }

  function updateAvailabilitySoundSettings(updates: Partial<AvailabilitySoundSettings>) {
    const nextSettings = { ...availabilitySoundSettingsRef.current, ...updates }
    availabilitySoundSettingsRef.current = nextSettings
    setAvailabilitySoundSettings(nextSettings)
    setNotificationSoundFeedback('')
    setNotificationSoundError('')
  }

  async function testAvailabilitySound() {
    const settings = availabilitySoundSettingsRef.current
    try {
      await playAvailabilitySound(settings.sound, settings.volume)
      setNotificationSoundFeedback('Aperçu joué : le navigateur a autorisé l’audio.')
      setNotificationSoundError('')
    } catch (error) {
      setNotificationSoundFeedback('')
      setNotificationSoundError(
        `Impossible de jouer le son. Essaie à nouveau avec le bouton « Tester le son » : ${
          error instanceof Error ? error.message : 'erreur audio inconnue.'
        }`,
      )
    }
  }

  async function enablePushNotifications() {
    setPushNotificationLoading(true)
    setPushNotificationError('')
    setPushNotificationFeedback('')
    try {
      if (!userId) {
        openModal('account')
        throw new Error('Connecte-toi pour recevoir les notifications sur cet appareil.')
      }
      if (!vapidPublicKey) {
        throw new Error('Le service push doit encore être configuré par l’administrateur.')
      }
      if (!isWebPushSupported()) {
        throw new Error('Ce navigateur ne prend pas en charge les notifications push.')
      }
      if (Notification.permission === 'denied') {
        throw new Error('Les notifications sont bloquées dans les paramètres de ton navigateur.')
      }

      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        throw new Error('Autorise les notifications pour les recevoir sur cet appareil.')
      }

      const registration = await navigator.serviceWorker.register(
        `${import.meta.env.BASE_URL}service-worker.js`,
        { scope: import.meta.env.BASE_URL },
      )
      await navigator.serviceWorker.ready
      let subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidPublicKey(vapidPublicKey),
        })
      }

      await sendPushNotificationAction({
        action: 'subscribe',
        subscription: getPushSubscriptionDetails(subscription),
        preferences: pushNotificationPreferencesRef.current,
      })
      setPushNotificationsEnabled(true)
      setPushNotificationFeedback('Les notifications push sont activées sur cet appareil.')
    } catch (error) {
      setPushNotificationError(
        error instanceof Error
          ? error.message
          : 'Impossible d’activer les notifications sur cet appareil.',
      )
    } finally {
      setPushNotificationLoading(false)
    }
  }

  async function removePushSubscription() {
    const registration = 'serviceWorker' in navigator
      ? await navigator.serviceWorker.getRegistration(getPushServiceWorkerScope())
      : undefined
    const subscription = await registration?.pushManager.getSubscription()
    const endpoint = subscription?.endpoint
    let removalError: unknown = null

    if (endpoint && userId) {
      try {
        await sendPushNotificationAction({ action: 'unsubscribe', endpoint })
      } catch (error) {
        removalError = error
      }
    }
    if (subscription) {
      try {
        const removed = await subscription.unsubscribe()
        if (!removed && !removalError) {
          removalError = new Error('Le navigateur n’a pas pu supprimer la souscription push.')
        }
      } catch (error) {
        if (!removalError) removalError = error
      }
    }

    setPushNotificationsEnabled(false)
    if (removalError) throw removalError
  }

  async function disablePushNotifications() {
    setPushNotificationLoading(true)
    setPushNotificationError('')
    setPushNotificationFeedback('')
    try {
      await removePushSubscription()
      setPushNotificationFeedback('Les notifications push sont désactivées sur cet appareil.')
    } catch (error) {
      setPushNotificationError(
        error instanceof Error
          ? error.message
          : 'Impossible de désactiver les notifications sur cet appareil.',
      )
    } finally {
      setPushNotificationLoading(false)
    }
  }

  async function updatePushNotificationPreference(
    key: keyof PushNotificationPreferences,
    value: boolean,
  ) {
    const previousPreferences = pushNotificationPreferencesRef.current
    const nextPreferences = { ...previousPreferences, [key]: value }
    pushNotificationPreferencesRef.current = nextPreferences
    setPushNotificationPreferences(nextPreferences)
    setPushNotificationError('')
    setPushNotificationFeedback('')

    if (!pushNotificationsEnabled) return

    setPushNotificationLoading(true)
    try {
      const registration = await navigator.serviceWorker.getRegistration(
        getPushServiceWorkerScope(),
      )
      const subscription = await registration?.pushManager.getSubscription()
      if (!subscription) {
        throw new Error('Aucune souscription push active n’a été trouvée sur cet appareil.')
      }
      await sendPushNotificationAction({
        action: 'subscribe',
        subscription: getPushSubscriptionDetails(subscription),
        preferences: nextPreferences,
      })
    } catch (error) {
      pushNotificationPreferencesRef.current = previousPreferences
      setPushNotificationPreferences(previousPreferences)
      setPushNotificationError(
        error instanceof Error
          ? error.message
          : 'Impossible d’enregistrer les préférences de notification.',
      )
    } finally {
      setPushNotificationLoading(false)
    }
  }

  useEffect(() => {
    window.localStorage.setItem(
      notificationSoundStorageKeys.enabled,
      String(availabilitySoundSettings.enabled),
    )
    window.localStorage.setItem(notificationSoundStorageKeys.sound, availabilitySoundSettings.sound)
    window.localStorage.setItem(
      notificationSoundStorageKeys.volume,
      String(availabilitySoundSettings.volume),
    )
  }, [availabilitySoundSettings])

  useEffect(() => {
    window.localStorage.setItem(
      pushPreferenceStorageKeys.enabled,
      String(pushNotificationsEnabled),
    )
    window.localStorage.setItem(
      pushPreferenceStorageKeys.listingInterests,
      String(pushNotificationPreferences.listingInterests),
    )
    window.localStorage.setItem(
      pushPreferenceStorageKeys.requestUpdates,
      String(pushNotificationPreferences.requestUpdates),
    )
  }, [pushNotificationsEnabled, pushNotificationPreferences])

  useEffect(() => {
    if (!userId || !isWebPushSupported()) return

    let active = true
    async function restorePushSubscription() {
      const registration = await navigator.serviceWorker.getRegistration(
        getPushServiceWorkerScope(),
      )
      const subscription = await registration?.pushManager.getSubscription()
      if (!subscription) {
        if (active) setPushNotificationsEnabled(false)
        return
      }

      if (active) setPushNotificationsEnabled(true)
      if (!vapidPublicKey) {
        if (active) {
          setPushNotificationError(
            'Les notifications push ne sont pas configurées sur cette version de l’application.',
          )
        }
        return
      }

      await sendPushNotificationAction({
        action: 'subscribe',
        subscription: getPushSubscriptionDetails(subscription),
        preferences: pushNotificationPreferencesRef.current,
      })
      if (active) {
        setPushNotificationsEnabled(true)
        setPushNotificationError('')
      }
    }

    void restorePushSubscription().catch((error: unknown) => {
      if (active) {
        setPushNotificationError(
          error instanceof Error
            ? error.message
            : 'Impossible de restaurer les notifications push sur cet appareil.',
        )
      }
    }).finally(() => {
      if (active) setPushNotificationLoading(false)
    })

    return () => {
      active = false
    }
  }, [userId])

  useEffect(() => {
    if (hasCountryPreference) {
      window.localStorage.setItem(preferredCountryStorageKey, selectedCountryCode)
    }
  }, [hasCountryPreference, selectedCountryCode])

  const setCountryPreference = useCallback((countryCode: string) => {
    countryPreferenceSetRef.current = true
    setHasCountryPreference(true)
    setSelectedCountryCode(countryCode)
  }, [])

  const filteredListings = useMemo(() => {
    const query = normalizeSearchText(searchText.trim())
    return listings
      .filter((listing) => {
        const country = getAfricanCountry(listing.countryCode)
        const searchableText = normalizeSearchText(
          `${listing.neighborhood} ${listing.title} ${listing.type} ${country?.nameFr ?? ''} ${country?.nameEn ?? ''} ${country?.searchNames?.join(' ') ?? ''} ${listing.countryCode} ${country?.dialCode ?? ''}`,
        )
        const matchesQuery =
          !query || searchableText.includes(query)
        const matchesType = selectedType === 'Tous les biens' || listing.type === selectedType
        return matchesQuery && matchesType
      })
      .sort(
        (left, right) =>
          Number(right.countryCode === selectedCountryCode) -
          Number(left.countryCode === selectedCountryCode),
      )
  }, [listings, searchText, selectedCountryCode, selectedType])

  const myListings = useMemo(
    () => listings.filter((listing) => myListingIds.includes(listing.id)),
    [listings, myListingIds],
  )
  const requestedListings = useMemo(
    () => listings.filter((listing) => requestedListingIds.includes(listing.id)),
    [listings, requestedListingIds],
  )
  const sentInterestRequests = useMemo(
    () => interestRequests.filter((request) => request.requesterId === userId),
    [interestRequests, userId],
  )
  const receivedInterestRequests = useMemo(
    () => interestRequests.filter((request) => request.ownerId === userId),
    [interestRequests, userId],
  )
  const requestedListingProfiles = useMemo(() => {
    const profiles: Listing[] = []
    for (const request of [...sentInterestRequests].sort((left, right) =>
      left.createdAt.localeCompare(right.createdAt),
    )) {
      const listing = listings.find((item) => item.id === request.listingId)
      if (listing) profiles.push(listing)
      if (profiles.length === 2) break
    }
    return profiles
  }, [sentInterestRequests, listings])
  const profileAvatarUrl = getProfilePhotoUrl(profileAvatarPath)
  const heroAvatarProfiles = [
    { url: profileAvatarUrl, name: userName || 'Ton profil' },
    ...requestedListingProfiles.map((listing) => ({
      url: listing.ownerAvatarUrl,
      name: listing.ownerName,
    })),
  ].slice(0, 3)
  while (heroAvatarProfiles.length < 3) {
    heroAvatarProfiles.push({ url: null, name: 'Profil Yindzo' })
  }
  const selectedListing =
    currentPage === 'listing'
      ? listings.find((listing) => listing.id === getListingIdFromHash()) ?? null
      : null
  const selectedListingImages = selectedListing
    ? selectedListing.imageUrls?.length
      ? selectedListing.imageUrls
      : [selectedListing.image]
    : []
  const selectedPhotoIndexForListing = Math.min(selectedPhotoIndex, selectedListingImages.length - 1)

  useEffect(
    () => () => previewUrlsRef.current.forEach((previewUrl) => URL.revokeObjectURL(previewUrl)),
    [],
  )

  useEffect(() => {
    if (!supabase) return

    let active = true
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return
      setUserId(session?.user.id ?? null)
      const phoneCountryCode = getAfricanCountryCodeFromPhone(session?.user.phone)
      if (
        phoneCountryCode &&
        (event === 'SIGNED_IN' ||
          (event === 'INITIAL_SESSION' && !countryPreferenceSetRef.current))
      ) {
        setCountryPreference(phoneCountryCode)
        setDraftCountryCode(phoneCountryCode)
      }
      const firstName = session?.user.user_metadata.first_name
      setUserName(
        typeof firstName === 'string' && firstName ? firstName : session ? 'Mon compte' : '',
      )
      const avatarPath = session?.user.user_metadata.avatar_path
      setProfileAvatarPath(typeof avatarPath === 'string' ? avatarPath : null)
      if (!session) setInterestRequests([])
      setAuthLoading(false)
      setAuthError('')
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) {
        setAuthError(`Impossible de vérifier la session : ${error.message}`)
      } else {
        const session = data.session
        setUserId(session?.user.id ?? null)
        const phoneCountryCode = getAfricanCountryCodeFromPhone(session?.user.phone)
        if (phoneCountryCode && !countryPreferenceSetRef.current) {
          setCountryPreference(phoneCountryCode)
          setDraftCountryCode(phoneCountryCode)
        }
        const firstName = session?.user.user_metadata.first_name
        setUserName(
          typeof firstName === 'string' && firstName ? firstName : session ? 'Mon compte' : '',
        )
        const avatarPath = session?.user.user_metadata.avatar_path
        setProfileAvatarPath(typeof avatarPath === 'string' ? avatarPath : null)
      }
      setAuthLoading(false)
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [setCountryPreference])

  useEffect(() => {
    if (!hasSupabaseSettings) return

    let active = true
    if (supabaseConfigurationError) return

    fetchPublishedListings()
      .then((publishedListings) => {
        if (active) setListings(publishedListings)
      })
      .catch((error: unknown) => {
        if (active) {
          setListingLoadError(
            error instanceof Error ? error.message : 'Une erreur inconnue a empêché le chargement des annonces.',
          )
        }
      })
      .finally(() => {
        if (active) setListingsLoading(false)
      })

    return () => {
      active = false
    }
  }, [listingRefreshKey])

  useEffect(() => {
    if (!supabase || !userId) return

    let active = true
    fetchMyListings(userId)
      .then((ownedListings) => {
        if (!active) return
        setMyListingIds(ownedListings.map((listing) => listing.id))
        setListings((current) => {
          const knownIds = new Set(current.map((listing) => listing.id))
          return [...current, ...ownedListings.filter((listing) => !knownIds.has(listing.id))]
        })
      })
      .catch((error: unknown) => {
        if (active) {
          setAuthError(
            error instanceof Error ? error.message : 'Une erreur inconnue a empêché le chargement de tes annonces.',
          )
        }
      })

    return () => {
      active = false
    }
  }, [userId])

  useEffect(() => {
    const client = supabase
    if (!client || !userId) return

    let active = true
    const currentUserId = userId
    requestStatusesRef.current.clear()
    async function refreshRequests() {
      try {
        const [requests, publishedListings] = await Promise.all([
          fetchInterestRequests(currentUserId),
          fetchPublishedListings(),
        ])
        if (active) {
          const newlyAvailableRequests = requests.filter(
            (request) =>
              request.requesterId === currentUserId &&
              request.status === 'available' &&
              requestStatusesRef.current.get(request.id) === 'pending',
          )
          requestStatusesRef.current = new Map(
            requests.map((request) => [request.id, request.status]),
          )
          setInterestRequests(requests)
          setListings(publishedListings)

          const preferences = notificationPreferencesRef.current
          if (
            newlyAvailableRequests.length > 0 &&
            preferences.enabled &&
            preferences.requestUpdates
          ) {
            const settings = availabilitySoundSettingsRef.current
            const firstRequest = newlyAvailableRequests[0]
            const listing = publishedListings.find(
              (publishedListing) => publishedListing.id === firstRequest.listingId,
            )
            setSuccessMessage(
              newlyAvailableRequests.length === 1
                ? `Bonne nouvelle : « ${listing?.title ?? 'un logement que tu suivais'} » est confirmé disponible.`
                : `${newlyAvailableRequests.length} logements que tu suivais viennent d’être confirmés disponibles.`,
            )
            if (settings.enabled) {
              void playAvailabilitySound(settings.sound, settings.volume).catch((error: unknown) => {
                if (active) {
                  setNotificationSoundError(
                    `Le son de notification n’a pas pu être joué. Utilise « Tester le son » dans les paramètres pour autoriser l’audio : ${
                      error instanceof Error ? error.message : 'erreur audio inconnue.'
                    }`,
                  )
                }
              })
            }
          }
        }
      } catch (error) {
        if (active) {
          setAuthError(
            error instanceof Error ? error.message : 'Une erreur inconnue a empêché le chargement des demandes.',
          )
        }
      }
    }

    void refreshRequests()
    const channel = subscribeToListingActivity(
      currentUserId,
      () => void refreshRequests(),
      (message) => {
        if (active) setAuthError(message)
      },
    )

    return () => {
      active = false
      if (channel) void client.removeChannel(channel)
    }
  }, [userId])

  useEffect(() => {
    function syncPageWithHistory() {
      const hash = window.location.hash
      if (hash === '#mon-espace') {
        setCurrentPage('profile')
      } else if (hash === '#deposer') {
        setCurrentPage('publish')
      } else if (hash === '#mentions-legales') {
        setCurrentPage('legal')
      } else {
        const listingId = getListingIdFromHash(hash)
        setCurrentPage(listingId ? 'listing' : 'home')
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    window.addEventListener('popstate', syncPageWithHistory)
    return () => window.removeEventListener('popstate', syncPageWithHistory)
  }, [listings])

  function openModal(nextModal: 'account') {
    setFormError('')
    setSuccessMessage('')
    setModal(nextModal)
  }

  function navigateToPublish() {
    setFormError('')
    setSuccessMessage('')
    setModal(null)
    setDraftCountryCode(selectedCountryCode)
    setCurrentPage('publish')
    if (window.location.hash !== '#deposer') {
      window.history.pushState(null, '', '#deposer')
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function navigateToListing(listing: Listing) {
    setSelectedPhotoIndex(0)
    setCurrentPage('listing')
    if (window.location.hash !== `#annonce-${listing.id}`) {
      window.history.pushState(null, '', `#annonce-${listing.id}`)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function replaceDraftPhotos(photos: DraftPhoto[]) {
    draftPhotosRef.current = photos
    setDraftPhotos(photos)
  }

  function clearDraftPhotos(preservePreviews = false) {
    if (!preservePreviews) {
      draftPhotosRef.current.forEach(({ previewUrl }) => {
        URL.revokeObjectURL(previewUrl)
        previewUrlsRef.current.delete(previewUrl)
      })
    }
    replaceDraftPhotos([])
  }

  async function handleDeleteListing(listing: Listing) {
    if (!myListingIds.includes(listing.id)) {
      setListingActionError('Tu ne peux supprimer que tes propres annonces.')
      return
    }
    if (!window.confirm(`Supprimer définitivement « ${listing.title} » ? Cette action ne peut pas être annulée.`)) {
      return
    }

    setDeletingListingId(listing.id)
    setListingActionError('')
    setSuccessMessage('')
    try {
      let cleanupWarning: string | null = null
      if (hasSupabaseSettings) {
        if (!supabase) {
          throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
        }
        if (!userId) {
          throw new Error('Connecte-toi pour supprimer cette annonce.')
        }
        cleanupWarning = await deletePublishedListing(listing.id, listing.imageUrls ?? [])
      }

      setListings((current) => current.filter((item) => item.id !== listing.id))
      setMyListingIds((current) => current.filter((id) => id !== listing.id))
      setRequestedListingIds((current) => current.filter((id) => id !== listing.id))
      setInterestRequests((current) => current.filter((request) => request.listingId !== listing.id))
      setInterestCounts((current) => {
        const next = { ...current }
        delete next[listing.id]
        return next
      })
      setSuccessMessage(cleanupWarning ?? 'Ton annonce a été supprimée.')
    } catch (error) {
      setListingActionError(
        error instanceof Error ? error.message : 'Une erreur inconnue a empêché la suppression.',
      )
    } finally {
      setDeletingListingId(null)
    }
  }

  async function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const title = String(formData.get('title') ?? '').trim()
    const neighborhood = String(formData.get('neighborhood') ?? '').trim()
    const submittedType = String(formData.get('type') ?? '')
    const type = isPropertyType(submittedType) ? submittedType : 'Appartement'
    const rent = Number(formData.get('rent'))
    const description = String(formData.get('description') ?? '').trim()
    const countryCode = String(formData.get('countryCode') ?? '')
    const fullText = `${title} ${neighborhood} ${description}`

    if (!getAfricanCountry(countryCode)) {
      setFormError('Choisis un pays valide pour cette annonce.')
      return
    }

    if (containsBlockedPhone(fullText)) {
      setFormError(
        'Les numéros commençant par 04, 05 ou 06 ne sont pas autorisés dans une annonce. Invite les personnes intéressées à utiliser le bouton dédié.',
      )
      return
    }

    if (draftPhotos.length > 12) {
      setFormError('Tu peux ajouter jusqu’à 12 photos par annonce.')
      return
    }
    if (draftPhotos.some(({ file }) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
      setFormError('Les photos doivent être au format JPG, PNG ou WebP.')
      return
    }
    if (draftPhotos.some(({ file }) => file.size > 5 * 1024 * 1024)) {
      setFormError('Chaque photo ne peut pas dépasser 5 Mo.')
      return
    }

    if (hasSupabaseSettings) {
      if (!supabase) {
        setFormError(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
        return
      }
      if (authLoading) {
        setFormError('Vérification de ta session en cours. Réessaie dans un instant.')
        return
      }
      if (!userId) {
        openModal('account')
        setFormError('Crée ton compte ou connecte-toi pour publier ton annonce.')
        return
      }
      setIsPublishing(true)
      setFormError('')
      try {
        const newListing = await publishListing({
          userId,
          title,
          neighborhood,
          type,
          bedrooms: Number(formData.get('bedrooms')) || 0,
          rent,
          description,
          countryCode,
          imageFiles: draftPhotos.map(({ file }) => file),
        })
        setListings((current) => [newListing, ...current])
        setMyListingIds((current) => [newListing.id, ...current])
        setSearchText('')
        setSelectedType('Tous les biens')
        clearDraftPhotos()
        setDraftRent(0)
        setDraftCountryCode(selectedCountryCode)
        setDraftType('Appartement')
        setDraftBedrooms(2)
        setSpaceTab('listings')
        navigateToProfile()
        setSuccessMessage('Ton annonce est publiée et enregistrée sur Yindzo.')
      } catch (error) {
        setFormError(
          error instanceof Error ? error.message : 'Une erreur inconnue a empêché la publication.',
        )
      } finally {
        setIsPublishing(false)
      }
      return
    }

    const newListing: Listing = {
      id: `demo-${Date.now()}`,
      title,
      neighborhood,
      type,
      bedrooms: Number(formData.get('bedrooms')) || 0,
      rent,
      description,
      countryCode,
      image:
        draftPhotos[0]?.previewUrl ||
        'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=960&q=85',
      imageUrls: draftPhotos.map(({ previewUrl }) => previewUrl),
      tag: 'Nouvelle annonce',
      ownerName: userName || 'Annonceur',
      ownerAvatarUrl: profileAvatarUrl,
      availabilityStatus: 'unconfirmed',
    }
    setListings((current) => [newListing, ...current])
    setMyListingIds((current) => [newListing.id, ...current])
    setSearchText('')
    setSelectedType('Tous les biens')
    setModal(null)
    clearDraftPhotos(true)
    setDraftRent(0)
    setDraftCountryCode(selectedCountryCode)
    setDraftType('Appartement')
    setDraftBedrooms(2)
    setSpaceTab('listings')
    navigateToProfile()
    setSuccessMessage('Ton annonce est publiée dans cette démonstration.')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const firstName = String(formData.get('firstName') ?? '').trim()
    const phone = String(formData.get('phone') ?? '').trim()
    const password = String(formData.get('password') ?? '')
    if (accountMode === 'signup' && firstName.length < 2) {
      setFormError('Entre un prénom valide.')
      return
    }
    if (hasSupabaseSettings && !/^\+[1-9]\d{7,14}$/.test(phone)) {
      setFormError('Entre ton numéro au format international, par exemple +2250700000000.')
      return
    }
    if (!hasSupabaseSettings && !/^[\d\s+().-]{8,}$/.test(phone)) {
      setFormError('Entre un numéro de téléphone valide.')
      return
    }
    if (password.length < 8) {
      setFormError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }
    if (hasSupabaseSettings) {
      if (!supabase) {
        setFormError(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
        return
      }

      setAuthSubmitting(true)
      setFormError('')
      try {
        const result =
          accountMode === 'signup'
            ? await supabase.auth.signUp({
                phone,
                password,
                options: { data: { first_name: firstName } },
              })
            : await supabase.auth.signInWithPassword({ phone, password })

        if (result.error) {
          throw new Error(result.error.message)
        }
        if (!result.data.session) {
          throw new Error(
            'Aucune session n’a été créée. Désactive la confirmation du téléphone dans Supabase Auth pour permettre la connexion immédiate sans code SMS.',
          )
        }

        setUserId(result.data.session.user.id)
        const phoneCountryCode = getAfricanCountryCodeFromPhone(result.data.session.user.phone)
        if (phoneCountryCode) {
          setCountryPreference(phoneCountryCode)
          setDraftCountryCode(phoneCountryCode)
        }
        const sessionName = result.data.session.user.user_metadata.first_name
        setUserName(typeof sessionName === 'string' && sessionName ? sessionName : firstName || 'Mon compte')
        setModal(null)
        setSuccessMessage(
          accountMode === 'signup'
            ? 'Compte créé. Tu es connecté(e) et tu peux publier ton annonce.'
            : 'Connexion réussie.',
        )
      } catch (error) {
        setFormError(error instanceof Error ? error.message : 'Une erreur inconnue a empêché la connexion.')
      } finally {
        setAuthSubmitting(false)
      }
      return
    }

    const phoneCountryCode = getAfricanCountryCodeFromPhone(phone)
    if (phoneCountryCode) {
      setCountryPreference(phoneCountryCode)
      setDraftCountryCode(phoneCountryCode)
    }
    setUserName(firstName || 'Mon compte')
    setModal(null)
    setSuccessMessage('Session de démonstration ouverte. Aucun compte n’est enregistré.')
  }

  async function handleProfilePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!userId || !supabase) {
      setProfilePhotoError('Connecte-toi avec un compte Yindzo pour ajouter une photo de profil.')
      return
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProfilePhotoError('Choisis une image JPG, PNG ou WebP.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setProfilePhotoError('La photo ne peut pas dépasser 5 Mo.')
      return
    }

    const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
    const avatarPath = `${userId}/avatar-${crypto.randomUUID()}.${extension}`
    const previousAvatarPath = profileAvatarPath
    const storage = supabase.storage.from('profile-photos')
    let uploadedPath: string | null = null
    let profileUpdated = false
    setProfilePhotoUploading(true)
    setProfilePhotoError('')
    setProfilePhotoFeedback('')

    try {
      const { error: uploadError } = await storage.upload(avatarPath, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false,
      })
      if (uploadError) {
        throw new Error(`Impossible d’envoyer la photo : ${uploadError.message}`)
      }
      uploadedPath = avatarPath

      const { error: profileError } = await supabase.auth.updateUser({
        data: { avatar_path: avatarPath },
      })
      if (profileError) {
        throw new Error(`Impossible d’enregistrer la photo sur ton compte : ${profileError.message}`)
      }
      profileUpdated = true
      setProfileAvatarPath(avatarPath)

      const { error: refreshError } = await supabase.auth.refreshSession()
      if (refreshError) {
        throw new Error(`La photo est enregistrée, mais le profil n’a pas pu être actualisé : ${refreshError.message}`)
      }
      await syncMyListingAvatar()
      const avatarUrl = getProfilePhotoUrl(avatarPath)
      setListings((current) =>
        current.map((listing) =>
          myListingIds.includes(listing.id) ? { ...listing, ownerAvatarUrl: avatarUrl } : listing,
        ),
      )

      let feedback = 'Photo ajoutée à ton profil et à tes annonces.'
      if (previousAvatarPath && previousAvatarPath.startsWith(`${userId}/`)) {
        const { error: cleanupError } = await storage.remove([previousAvatarPath])
        if (cleanupError) {
          feedback += ` L’ancienne photo n’a pas pu être supprimée : ${cleanupError.message}`
        }
      }
      setProfilePhotoFeedback(feedback)
    } catch (error) {
      let message = error instanceof Error ? error.message : 'Une erreur inconnue a empêché la mise à jour.'
      if (profileUpdated) {
        message = `La photo est enregistrée sur ton compte, mais sa synchronisation sur les annonces a échoué : ${message}`
      } else if (uploadedPath) {
        const { error: cleanupError } = await storage.remove([uploadedPath])
        if (cleanupError) message += ` Le nettoyage de la photo envoyée a aussi échoué : ${cleanupError.message}`
      }
      setProfilePhotoError(message)
    } finally {
      setProfilePhotoUploading(false)
    }
  }

  async function handleRemoveProfilePhoto() {
    if (!userId || !supabase || !profileAvatarPath) return

    const previousAvatarPath = profileAvatarPath
    const storage = supabase.storage.from('profile-photos')
    setProfilePhotoUploading(true)
    setProfilePhotoError('')
    setProfilePhotoFeedback('')

    try {
      const { error: profileError } = await supabase.auth.updateUser({
        data: { avatar_path: null },
      })
      if (profileError) {
        throw new Error(`Impossible de retirer la photo du compte : ${profileError.message}`)
      }
      setProfileAvatarPath(null)
      const { error: refreshError } = await supabase.auth.refreshSession()
      if (refreshError) {
        throw new Error(`La photo est retirée du compte, mais le profil n’a pas pu être actualisé : ${refreshError.message}`)
      }
      await syncMyListingAvatar()
      setListings((current) =>
        current.map((listing) =>
          myListingIds.includes(listing.id) ? { ...listing, ownerAvatarUrl: null } : listing,
        ),
      )

      if (previousAvatarPath.startsWith(`${userId}/`)) {
        const { error: cleanupError } = await storage.remove([previousAvatarPath])
        if (cleanupError) {
          throw new Error(`La photo a été retirée du profil, mais son fichier n’a pas pu être supprimé : ${cleanupError.message}`)
        }
      }
      setProfilePhotoFeedback('Photo retirée de ton profil et de tes annonces.')
    } catch (error) {
      setProfilePhotoError(error instanceof Error ? error.message : 'Une erreur inconnue a empêché le retrait.')
    } finally {
      setProfilePhotoUploading(false)
    }
  }

  async function handleSignOut() {
    if (!supabase) return
    if (pushNotificationsEnabled) {
      try {
        await removePushSubscription()
      } catch (error) {
        setPushNotificationError(
          error instanceof Error
            ? error.message
            : 'La souscription push n’a pas pu être supprimée de cet appareil.',
        )
      }
    }
    const { error } = await supabase.auth.signOut()
    if (error) {
      setAuthError(`Impossible de se déconnecter : ${error.message}`)
      return
    }
    setUserId(null)
    setUserName('')
    setMyListingIds([])
    setSuccessMessage('Tu es déconnecté(e).')
  }

  async function handleInterest(listing: Listing) {
    if (listing.availabilityStatus === 'unavailable' || myListingIds.includes(listing.id)) return

    if (hasSupabaseSettings) {
      if (!userId) {
        openModal('account')
        setFormError('Connecte-toi ou crée un compte pour demander si le logement est toujours disponible.')
        return
      }

      if (sentInterestRequests.some((request) => request.listingId === listing.id)) {
        setSuccessMessage('Ta demande a déjà été envoyée à l’annonceur.')
        return
      }

      setInterestSubmittingId(listing.id)
      try {
        const request = await createInterestRequest(listing.id)
        setInterestRequests((current) => [request, ...current])
        if (vapidPublicKey) {
          void sendPushNotificationAction({
            action: 'request_created',
            requestId: request.id,
          }).catch((error: unknown) => {
            setPushNotificationError(
              `La demande a été envoyée, mais l’annonceur n’a pas pu être averti sur son téléphone : ${
                error instanceof Error ? error.message : 'erreur push inconnue.'
              }`,
            )
          })
        }
        setSuccessMessage(
          `Ta demande a été envoyée à ${listing.ownerName} pour « ${listing.title} ».`,
        )
      } catch (error) {
        setAuthError(
          error instanceof Error ? error.message : 'Une erreur inconnue a empêché l’envoi de ta demande.',
        )
      } finally {
        setInterestSubmittingId(null)
      }
      return
    }

    if (requestedListingIds.includes(listing.id)) {
      setSuccessMessage('Ta demande a déjà été envoyée à l’annonceur.')
      return
    }

    const newCount = (interestCounts[listing.id] ?? 0) + 1
    setRequestedListingIds((current) => [...current, listing.id])
    setInterestCounts((current) => ({ ...current, [listing.id]: newCount }))
    setSuccessMessage(
      `Ta demande a été envoyée à l’annonceur pour « ${listing.title} ».`,
    )
  }

  async function handleInterestResponse(request: InterestRequest, available: boolean) {
    setInterestResponseId(request.id)
    try {
      await respondToInterestRequest(request.id, available)
      const status: InterestStatus = available ? 'available' : 'unavailable'
      setInterestRequests((current) =>
        current.map((item) =>
          item.id === request.id
            ? { ...item, status, respondedAt: new Date().toISOString() }
            : item,
        ),
      )
      setListings((current) =>
        current.map((listing) =>
          listing.id === request.listingId
            ? { ...listing, availabilityStatus: status }
            : listing,
        ),
      )
      if (available && vapidPublicKey) {
        void sendPushNotificationAction({
          action: 'availability_confirmed',
          requestId: request.id,
        }).catch((error: unknown) => {
          setPushNotificationError(
            `La disponibilité a été confirmée, mais la personne intéressée n’a pas pu être avertie sur son téléphone : ${
              error instanceof Error ? error.message : 'erreur push inconnue.'
            }`,
          )
        })
      }
      setSuccessMessage(
        available
          ? 'Tu as confirmé que le logement est toujours disponible.'
          : 'Tu as indiqué que le logement n’est plus disponible.',
      )
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Une erreur inconnue a empêché l’enregistrement de la réponse.',
      )
    } finally {
      setInterestResponseId(null)
    }
  }

  function resetPage() {
    setCurrentPage('home')
    setSearchText('')
    setSelectedType('Tous les biens')
    if (window.location.hash !== '#accueil') {
      window.history.pushState(null, '', '#accueil')
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function navigateToProfile() {
    setCurrentPage('profile')
    if (window.location.hash !== '#mon-espace') {
      window.history.pushState(null, '', '#mon-espace')
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function navigateToLegal() {
    setCurrentPage('legal')
    if (window.location.hash !== '#mentions-legales') {
      window.history.pushState(null, '', '#mentions-legales')
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function navigateToSection(sectionId: string) {
    setCurrentPage('home')
    if (window.location.hash !== `#${sectionId}`) {
      window.history.pushState(null, '', `#${sectionId}`)
    }
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' })
    }, 0)
  }

  const selectedFees = selectedListing
    ? getFees(selectedListing.rent, selectedListing.countryCode)
    : null
  const selectedCountryFeePolicy = getCountryFeePolicy(selectedCountryCode)
  const draftFeePolicy = getCountryFeePolicy(draftCountryCode)
  const selectedInterestRequest = selectedListing
    ? sentInterestRequests.find((request) => request.listingId === selectedListing.id)
    : undefined
  const draftFees = draftRent > 0 ? getFees(draftRent, draftCountryCode) : null
  const sentRequestCount = hasSupabaseSettings ? sentInterestRequests.length : requestedListings.length
  const receivedRequestCount = receivedInterestRequests.length

  function hasSentRequest(listingId: string) {
    return hasSupabaseSettings
      ? sentInterestRequests.some((request) => request.listingId === listingId)
      : requestedListingIds.includes(listingId)
  }

  function getListingInterestCount(listingId: string) {
    return hasSupabaseSettings
      ? receivedInterestRequests.filter((request) => request.listingId === listingId).length
      : interestCounts[listingId] ?? 0
  }

  return (
    <div className={`app-shell${currentPage === 'home' ? ' home-page' : ''}`} id="accueil">
      <header className="topbar">
        <a className="brand" href="#accueil" onClick={resetPage} aria-label="Yindzo, accueil">
          <span className="brand-mark" aria-hidden="true"><img src={logoSrc} alt="" /></span>
          <span>Yindzo</span>
        </a>
        <nav className="main-nav" aria-label="Navigation principale">
          <a className={currentPage === 'home' ? 'active' : ''} href="#annonces" onClick={(event) => { event.preventDefault(); navigateToSection('annonces') }}>Trouver un logement</a>
          <a href="#comment-ca-marche" onClick={(event) => { event.preventDefault(); navigateToSection('comment-ca-marche') }}>Comment ça marche</a>
        </nav>
        <div className="top-actions">
          {userName ? (
            <button className="account-name" onClick={navigateToProfile}>
              Bonjour, {userName}
            </button>
          ) : (
            <button className="login-link" onClick={() => openModal('account')}>
              Se connecter
            </button>
          )}
          <button
            className="profile-button"
            onClick={navigateToProfile}
            aria-label="Ouvrir Mon espace"
            title="Mon espace"
          >
            {profileAvatarUrl ? (
              <img src={profileAvatarUrl} alt="" />
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
              </svg>
            )}
            <span>Mon espace</span>
          </button>
          <button className="button button-dark top-publish" onClick={navigateToPublish}>
            <span aria-hidden="true">＋</span> Déposer une annonce
          </button>
        </div>
      </header>

      {currentPage === 'home' && (
        <section className="search-panel" aria-label="Recherche de logement">
          <div className="search-field">
            <span className="field-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
            </span>
            <span className="search-input-wrap">
              <span className="search-label">Où souhaites-tu habiter ?</span>
              <input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Ville, pays ou type de logement..."
                aria-label="Rechercher par ville, pays ou type de bien"
              />
            </span>
            <span className="search-divider" />
            <span className="search-type-wrap">
              <span className="search-label">Type de logement</span>
              <select
                aria-label="Filtrer par type de logement"
                value={selectedType}
                onChange={(event) => setSelectedType(event.target.value)}
              >
                {homeTypes.map((type) => <option key={type}>{type}</option>)}
              </select>
            </span>
          </div>
          <label className="country-filter">
            <span className="search-label">Pays à privilégier</span>
            <select
            aria-label="Choisir le pays à afficher en premier"
            value={selectedCountryCode}
            onChange={(event) => setCountryPreference(event.target.value)}
            >
            {AFRICAN_COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>{country.nameFr}</option>
            ))}
            </select>
            <small className="country-filter-hint">
            Les autres pays restent visibles. {userId
              ? 'Pays déduit de l’indicatif du compte, modifiable ici.'
              : 'Côte d’Ivoire par défaut ; choix mémorisé.'}
            </small>
          </label>
            <span className="search-button-icon" aria-hidden="true">⌕</span>
          <button className="button button-primary search-button" onClick={() => navigateToSection('annonces')}>
            Voir les annonces <span aria-hidden="true">→</span>
          </button>
        </section>
      )}

      <main>
        {authError && (
          <div className="form-error" role="alert">
            {authError}
            <button aria-label="Fermer le message" onClick={() => setAuthError('')}>×</button>
          </div>
        )}
        {notificationSoundError && (
          <div className="form-error" role="alert">
            {notificationSoundError}
            <button aria-label="Fermer le message audio" onClick={() => setNotificationSoundError('')}>×</button>
          </div>
        )}
        {pushNotificationError && (
          <div className="form-error" role="alert">
            {pushNotificationError}
            <button aria-label="Fermer le message push" onClick={() => setPushNotificationError('')}>×</button>
          </div>
        )}
        {successMessage && (
          <div className="success-banner" role="status">
            <span>✓</span> {successMessage}
            <button aria-label="Fermer le message" onClick={() => setSuccessMessage('')}>×</button>
          </div>
        )}
        {currentPage === 'home' ? (
          <>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-pin" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M12 22s7-5.2 7-12a7 7 0 1 0-14 0c0 6.8 7 12 7 12Z" /><circle cx="12" cy="10" r="2.5" /></svg>
              </span>
              La location, sans détour
            </div>
            <h1>Le prochain chez-toi,<br />sans <span>frais cachés.</span></h1>
            <span className="hero-accent" aria-hidden="true" />
            <p className="hero-description">
              Trouve ton logement directement auprès de la personne qui y habite.
              Des annonces transparentes, des échanges simples, et moins de frais.
            </p>
            <div className="hero-proof">
              <div className="avatar-stack" aria-hidden="true">
                {heroAvatarProfiles.map((profile, index) => (
                  <span key={`${profile.name}-${index}`} title={profile.name}>
                    {profile.url ? <img src={profile.url} alt="" /> : getInitials(profile.name)}
                  </span>
                ))}
              </div>
              <p><strong>De vraies personnes,</strong><br />des annonces de confiance.</p>
            </div>
          </div>
          <div className="hero-visual">
            <img
              className="hero-photo"
              src="https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1400&q=90"
              alt="Salon lumineux d'un logement moderne"
            />
            <div className="photo-caption"><span className="caption-pin">⌖</span> Des logements près de toi</div>
            <div className="savings-card">
              <span className="savings-icon">↗</span>
              <div><small>Économies possibles</small><strong>Jusqu’à {formatMoney(convertXofToLocalCurrency(15000, selectedCountryCode), selectedCountryCode)}</strong></div>
              <span className="savings-note">sur l’exemple<br />à {formatMoney(convertXofToLocalCurrency(50000, selectedCountryCode), selectedCountryCode)}</span>
            </div>
            <div className="visual-sparkle" aria-hidden="true">✳</div>
          </div>
        </section>

        <section className="listings-section" id="annonces">
          <div className="section-heading">
            <div>
              <span className="section-kicker">SÉLECTION YINDZO</span>
              <h2>Un logement qui te ressemble.</h2>
              <p>Les annonces sont publiées par celles et ceux qui y vivent.</p>
            </div>
            <div className="listing-count"><span className="online-dot" /> {filteredListings.length} logements disponibles</div>
          </div>
          <div className="type-chips" aria-label="Filtres rapides par type">
            {homeTypes.map((type) => (
              <button
                className={`filter-chip${selectedType === type ? ' selected' : ''}`}
                key={type}
                onClick={() => setSelectedType(type)}
              >
                {type}
              </button>
            ))}
          </div>

          {listingsLoading ? (
            <p className="listing-status" role="status">Chargement des annonces...</p>
          ) : listingLoadError ? (
            <div className="listing-status listing-status-error" role="alert">
              <p>{listingLoadError}</p>
              <button
                className="text-button"
                onClick={() => {
                  setListingLoadError('')
                  setListingsLoading(true)
                  setListingRefreshKey((current) => current + 1)
                }}
              >
                Réessayer
              </button>
            </div>
          ) : filteredListings.length ? (
            <div className="listing-grid">
              {filteredListings.map((listing) => {
                const fees = getFees(listing.rent, listing.countryCode)
                const country = getAfricanCountry(listing.countryCode)
                return (
                  <article className="listing-card" key={listing.id}>
                    <button className="listing-image-button" onClick={() => navigateToListing(listing)} aria-label={`Voir ${listing.title}`}>
                      <img src={listing.image} alt={listing.title} className="listing-image" />
                      <span className="listing-tag">{listing.tag}</span>
                      <span className="image-arrow" aria-hidden="true">↗</span>
                    </button>
                    <div className="listing-content">
                      <div className="listing-location"><span aria-hidden="true">⌖</span> {listing.neighborhood} · {country?.nameFr}</div>
                      <h3>{listing.title}</h3>
                      <div className="listing-owner">
                        <span className="listing-owner-avatar">
                          {listing.ownerAvatarUrl ? (
                            <img src={listing.ownerAvatarUrl} alt="" />
                          ) : (
                            getInitials(listing.ownerName)
                          )}
                        </span>
                        <span><small>Publié par</small>{listing.ownerName}</span>
                      </div>
                      <div className="listing-meta">
                        <span>{listing.type}</span>
                        {listing.bedrooms > 0 && <><i /><span>{listing.bedrooms} {listing.bedrooms === 1 ? 'chambre' : 'chambres'}</span></>}
                        <i /> <span>Disponible bientôt</span>
                      </div>
                      <div className="listing-bottom">
                        <div className="rent-price">{formatMoney(listing.rent, listing.countryCode)}<small> / mois</small></div>
                        <div className="entry-price"><span>Commission à prévoir</span><strong>{formatMoney(fees.total, listing.countryCode)}</strong></div>
                      </div>
                      <button className="card-link" onClick={() => navigateToListing(listing)}>Voir le logement <span>→</span></button>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="empty-state">
              <span aria-hidden="true">⌕</span>
              <h3>Aucun logement trouvé pour l’instant</h3>
              <p>Essaie un autre quartier ou enlève le filtre de type.</p>
              <button className="button button-outline" onClick={resetPage}>Réinitialiser la recherche</button>
            </div>
          )}
          <p className="demo-note">Commission calculée automatiquement : {formatMoney(selectedCountryFeePolicy.fixedFee, selectedCountryCode)} si le loyer est inférieur à {formatMoney(selectedCountryFeePolicy.rentThreshold, selectedCountryCode)}, sinon 1/4 du loyer. Conversion au taux du {FEE_RATE_REFERENCE_DATE}, avec ajustement PPA si le niveau des prix dépasse de plus de 5 % celui du Congo.</p>
        </section>

        <section className="how-section" id="comment-ca-marche">
          <div className="how-intro">
            <span className="section-kicker">SIMPLE COMME BONJOUR</span>
            <h2>La location,<br /><span>en plus humain.</span></h2>
            <p>Un parcours plus clair pour la personne qui cherche comme pour celle qui part.</p>
            <button className="text-button" onClick={navigateToPublish}>Tu libères ton logement ? <span>Publie ton annonce →</span></button>
          </div>
          <div className="steps">
            <article className="step-card">
              <span className="step-number">01</span>
              <span className="step-icon step-icon-green" aria-hidden="true">⌕</span>
              <h3>Tu trouves</h3>
              <p>Filtre les annonces par quartier, type de logement et budget.</p>
            </article>
            <article className="step-card">
              <span className="step-number">02</span>
              <span className="step-icon step-icon-yellow" aria-hidden="true">↔</span>
              <h3>Vous échangez</h3>
              <p>Signale ton intérêt en un clic, sans envoyer de message direct.</p>
            </article>
            <article className="step-card">
              <span className="step-number">03</span>
              <span className="step-icon step-icon-pink" aria-hidden="true">♡</span>
              <h3>Tu emménages</h3>
              <p>Le montant à prévoir est affiché avant même la première visite.</p>
            </article>
          </div>
        </section>

        <section className="publish-banner">
          <div className="banner-mark" aria-hidden="true">⌂</div>
          <div><span className="section-kicker">TON LOGEMENT, TON ANNONCE</span><h2>Tu t’apprêtes à déménager ?</h2><p>Aide la prochaine personne à trouver son chez-soi, et récupère une partie des frais.</p></div>
          <button className="button button-dark" onClick={navigateToPublish}>Publier mon logement <span>→</span></button>
        </section>
          </>
        ) : currentPage === 'profile' ? (
          <section className="profile-page" id="mon-espace">
            <button className="back-link" onClick={() => navigateToSection('annonces')}>
              <span aria-hidden="true">←</span> Retour aux logements
            </button>
            <div className="profile-page-heading">
              <span className="profile-page-avatar" aria-hidden="true">
                {profileAvatarUrl ? (
                  <img src={profileAvatarUrl} alt="" />
                ) : (
                  <svg viewBox="0 0 24 24">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
                  </svg>
                )}
              </span>
              <div>
                <span className="section-kicker">ESPACE PERSONNEL</span>
                <h1>Mon espace</h1>
                <p>{userName ? `Bonjour ${userName}, voici ton activité sur Yindzo.` : 'Retrouve ici tes annonces et tes demandes d’intérêt.'}</p>
              </div>
              {!userName && (
                <button className="button button-outline profile-signin" onClick={() => openModal('account')}>
                  Se connecter / créer un compte
                </button>
              )}
              {userId && (
                <button className="button button-outline profile-signin" onClick={handleSignOut}>
                  Se déconnecter
                </button>
              )}
            </div>
            <div className="profile-stats">
              <div><span>Mes annonces</span><strong>{myListings.length}</strong></div>
              <div><span>Demandes envoyées</span><strong>{sentRequestCount}</strong></div>
              <div><span>Demandes reçues</span><strong>{receivedRequestCount}</strong></div>
            </div>
            <section className="profile-activity" aria-labelledby="profile-activity-title">
              <div className="profile-activity-heading">
                <div>
                  <span className="section-kicker">{spaceTab === 'settings' ? 'PRÉFÉRENCES DU COMPTE' : 'SUIVI DE TON ACTIVITÉ'}</span>
                  <h2 id="profile-activity-title">
                    {spaceTab === 'settings'
                      ? 'Paramètres'
                      : spaceTab === 'sent-requests'
                        ? 'Mes demandes envoyées'
                        : spaceTab === 'received-requests'
                          ? 'Demandes reçues'
                          : 'Tes logements'}
                  </h2>
                </div>
                <button className="button button-primary" onClick={navigateToPublish}>
                  <span aria-hidden="true">＋</span> Déposer une annonce
                </button>
              </div>
              <div className="space-tabs" role="tablist" aria-label="Contenu de mon espace">
                <button
                  className={spaceTab === 'listings' ? 'selected' : ''}
                  role="tab"
                  aria-selected={spaceTab === 'listings'}
                  onClick={() => setSpaceTab('listings')}
                >
                  Mes annonces <span>{myListings.length}</span>
                </button>
                <button
                  className={spaceTab === 'sent-requests' ? 'selected' : ''}
                  role="tab"
                  aria-selected={spaceTab === 'sent-requests'}
                  onClick={() => setSpaceTab('sent-requests')}
                >
                  Demandes envoyées <span>{sentRequestCount}</span>
                </button>
                <button
                  className={spaceTab === 'received-requests' ? 'selected' : ''}
                  role="tab"
                  aria-selected={spaceTab === 'received-requests'}
                  onClick={() => setSpaceTab('received-requests')}
                >
                  Demandes reçues <span>{receivedRequestCount}</span>
                </button>
                <button
                  className={spaceTab === 'settings' ? 'selected' : ''}
                  role="tab"
                  aria-selected={spaceTab === 'settings'}
                  onClick={() => setSpaceTab('settings')}
                >
                  Paramètres
                </button>
              </div>
              {listingActionError && <p className="form-error listing-action-error" role="alert">{listingActionError}</p>}
              {spaceTab === 'settings' ? (
                <div className="notification-settings">
                  <section className="profile-photo-settings" aria-labelledby="profile-photo-heading">
                    <div className="profile-photo-preview" aria-hidden="true">
                      {profileAvatarUrl ? (
                        <img src={profileAvatarUrl} alt="" />
                      ) : (
                        <span>{getInitials(userName)}</span>
                      )}
                    </div>
                    <div className="profile-photo-content">
                      <h3 id="profile-photo-heading">Photo de profil</h3>
                      <p>
                        Elle sera visible sur tes annonces et dans les profils présentés sur l’accueil.
                        Cette photo sera publique.
                      </p>
                      {!userId || !supabase ? (
                        <p>Connecte-toi avec un compte Yindzo pour ajouter une photo.</p>
                      ) : (
                        <div className="profile-photo-actions">
                          <label className="button button-outline profile-photo-upload">
                            {profilePhotoUploading ? 'Enregistrement...' : profileAvatarPath ? 'Changer la photo' : 'Ajouter une photo'}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              disabled={profilePhotoUploading}
                              onChange={(event) => void handleProfilePhotoChange(event)}
                            />
                          </label>
                          {profileAvatarPath && (
                            <button
                              className="text-button"
                              type="button"
                              disabled={profilePhotoUploading}
                              onClick={() => void handleRemoveProfilePhoto()}
                            >
                              Retirer la photo
                            </button>
                          )}
                        </div>
                      )}
                      {profilePhotoError && <p className="form-error" role="alert">{profilePhotoError}</p>}
                      {profilePhotoFeedback && <p className="profile-photo-feedback" role="status">{profilePhotoFeedback}</p>}
                      <small>JPG, PNG ou WebP, 5 Mo maximum.</small>
                    </div>
                  </section>
                  <div className="settings-intro">
                    <h3>Gérer mes notifications</h3>
                    <p>Choisis les alertes que tu souhaites recevoir dans l’application.</p>
                  </div>
                  <label className="setting-row">
                    <span><strong>Notifications dans l’application</strong><small>Active ou désactive toutes les notifications Yindzo.</small></span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={notificationPreferences.enabled}
                      onChange={(event) => updateNotificationPreference('enabled', event.target.checked)}
                    />
                  </label>
                  <label className="setting-row">
                    <span><strong>Intérêt pour mes annonces</strong><small>Être averti quand une personne s’intéresse à un logement que j’ai publié.</small></span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={notificationPreferences.listingInterests}
                      disabled={!notificationPreferences.enabled}
                      onChange={(event) => updateNotificationPreference('listingInterests', event.target.checked)}
                    />
                  </label>
                  <label className="setting-row">
                    <span><strong>Suivi de mes demandes</strong><small>Recevoir les mises à jour concernant les logements qui m’intéressent.</small></span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={notificationPreferences.requestUpdates}
                      disabled={!notificationPreferences.enabled}
                      onChange={(event) => updateNotificationPreference('requestUpdates', event.target.checked)}
                    />
                  </label>
                  <section className="availability-sound-settings phone-push-settings" aria-labelledby="push-notification-heading">
                    <div className="settings-intro">
                      <h3 id="push-notification-heading">Notifications sur le téléphone</h3>
                      <p>Reçois une alerte système pour les nouvelles demandes sur tes annonces et les confirmations de disponibilité, même lorsque Yindzo est fermé.</p>
                    </div>
                    {!userId ? (
                      <div className="push-sign-in">
                        <p>Connecte-toi pour activer les notifications sur cet appareil.</p>
                        <button className="button button-outline" type="button" onClick={() => openModal('account')}>
                          Se connecter
                        </button>
                      </div>
                    ) : (
                      <>
                        <label className="setting-row">
                          <span><strong>Activer sur cet appareil</strong><small>Le navigateur demandera l’autorisation d’afficher des notifications.</small></span>
                          <input
                            type="checkbox"
                            role="switch"
                            checked={pushNotificationsEnabled}
                            disabled={
                              pushNotificationLoading ||
                              (!pushNotificationsEnabled &&
                                (!vapidPublicKey || !isWebPushSupported()))
                            }
                            onChange={(event) =>
                              void (event.target.checked
                                ? enablePushNotifications()
                                : disablePushNotifications())
                            }
                          />
                        </label>
                        <label className="setting-row">
                          <span><strong>Demandes sur mes annonces</strong><small>M’avertir lorsqu’une personne s’intéresse à un logement que j’ai publié.</small></span>
                          <input
                            type="checkbox"
                            role="switch"
                            checked={pushNotificationPreferences.listingInterests}
                            disabled={!pushNotificationsEnabled || pushNotificationLoading}
                            onChange={(event) =>
                              void updatePushNotificationPreference('listingInterests', event.target.checked)
                            }
                          />
                        </label>
                        <label className="setting-row">
                          <span><strong>Disponibilité de mes demandes</strong><small>M’avertir lorsqu’un annonceur confirme qu’un logement qui m’intéresse est disponible.</small></span>
                          <input
                            type="checkbox"
                            role="switch"
                            checked={pushNotificationPreferences.requestUpdates}
                            disabled={!pushNotificationsEnabled || pushNotificationLoading}
                            onChange={(event) =>
                              void updatePushNotificationPreference('requestUpdates', event.target.checked)
                            }
                          />
                        </label>
                        {pushNotificationFeedback && (
                          <p className="sound-feedback push-feedback" role="status">
                            {pushNotificationFeedback}
                          </p>
                        )}
                      </>
                    )}
                    {!vapidPublicKey && (
                      <p className="settings-note">Le service push doit encore être configuré par l’administrateur.</p>
                    )}
                    {userId && !isWebPushSupported() && (
                      <p className="settings-note">Ce navigateur ne prend pas en charge les notifications push.</p>
                    )}
                    <p className="settings-note">Sur iPhone/iPad, ajoute Yindzo à l’écran d’accueil puis autorise les notifications. Lorsque l’application est fermée, le téléphone utilise son son système ; la sonnerie choisie dans Yindzo ne joue que lorsque l’application est ouverte.</p>
                  </section>
                  <section className="availability-sound-settings" aria-labelledby="availability-sound-heading">
                    <div className="settings-intro">
                      <h3 id="availability-sound-heading">Son des annonces disponibles</h3>
                      <p>Choisis le son joué quand un annonceur confirme la disponibilité d’un logement qui t’intéresse.</p>
                    </div>
                    <label className="setting-row">
                      <span><strong>Activer le son</strong><small>Une alerte sonore sera jouée pour chaque confirmation de disponibilité.</small></span>
                      <input
                        type="checkbox"
                        role="switch"
                        checked={availabilitySoundSettings.enabled}
                        disabled={!notificationPreferences.enabled || !notificationPreferences.requestUpdates}
                        onChange={(event) => updateAvailabilitySoundSettings({ enabled: event.target.checked })}
                      />
                    </label>
                    <div className="sound-controls">
                      <label className="sound-control">
                        <span>Sonnerie</span>
                        <select
                          value={availabilitySoundSettings.sound}
                          disabled={!availabilitySoundSettings.enabled}
                          onChange={(event) => {
                            if (isAvailabilitySound(event.target.value)) {
                              updateAvailabilitySoundSettings({ sound: event.target.value })
                            }
                          }}
                        >
                          {availabilitySounds.map((sound) => (
                            <option key={sound.value} value={sound.value}>{sound.label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="sound-control sound-volume-control">
                        <span>Volume <strong>{availabilitySoundSettings.volume}%</strong></span>
                        <input
                          type="range"
                          min="20"
                          max="100"
                          step="5"
                          value={availabilitySoundSettings.volume}
                          disabled={!availabilitySoundSettings.enabled}
                          onChange={(event) =>
                            updateAvailabilitySoundSettings({ volume: Number(event.target.value) })
                          }
                        />
                      </label>
                      <button
                        className="button button-outline sound-test-button"
                        type="button"
                        disabled={!availabilitySoundSettings.enabled}
                        onClick={() => void testAvailabilitySound()}
                      >
                        Tester le son
                      </button>
                      {notificationSoundFeedback && (
                        <p className="sound-feedback" role="status">{notificationSoundFeedback}</p>
                      )}
                    </div>
                    <p className="settings-note">Le son est diffusé lorsque l’application est ouverte. Clique une fois sur « Tester le son » pour autoriser l’audio dans ton navigateur. Tes choix sont enregistrés sur cet appareil.</p>
                  </section>
                  <p className="settings-note">Les autres préférences de notification sont conservées pendant cette session de démonstration.</p>
                  <section className="legal-settings-card">
                    <div>
                      <h3>Informations légales et confidentialité</h3>
                      <p>Consulte les informations sur l’éditeur, les données et leur traitement.</p>
                    </div>
                    <button className="button button-outline" type="button" onClick={navigateToLegal}>
                      Consulter <span aria-hidden="true">→</span>
                    </button>
                  </section>
                </div>
              ) : spaceTab === 'listings' ? (
                myListings.length ? (
                  <div className="space-list">
                    {myListings.map((listing) => (
                      <article className="space-listing" key={listing.id}>
                        <img src={listing.image} alt="" />
                        <div className="space-listing-copy">
                          <span>{listing.neighborhood} · {listing.type}</span>
                          <h3>{listing.title}</h3>
                          <p>{formatMoney(listing.rent, listing.countryCode)} / mois · Ta part estimée : {formatMoney(getFees(listing.rent, listing.countryCode).occupant, listing.countryCode)}</p>
                        </div>
                        <div className="space-listing-actions">
                          <strong className="interest-count">
                            {getListingInterestCount(listing.id)} personne{getListingInterestCount(listing.id) === 1 ? '' : 's'} intéressée{getListingInterestCount(listing.id) === 1 ? '' : 's'}
                          </strong>
                          <button
                            className="delete-listing-button"
                            type="button"
                            disabled={deletingListingId !== null}
                            onClick={() => handleDeleteListing(listing)}
                          >
                            {deletingListingId === listing.id ? 'Suppression…' : 'Supprimer'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="space-empty">
                    <h3>Tu n’as pas encore publié d’annonce.</h3>
                    <p>Quand tu libères ton logement, publie-le ici pour suivre les personnes intéressées.</p>
                    <button className="button button-outline" onClick={navigateToPublish}>Déposer une annonce</button>
                  </div>
                )
              ) : spaceTab === 'sent-requests' ? (
                hasSupabaseSettings ? (
                  sentInterestRequests.length ? (
                    <div className="space-list">
                      {sentInterestRequests.map((request) => {
                        const listing = listings.find((item) => item.id === request.listingId)
                        if (!listing) return null
                        return (
                          <article className="interest-request-card" key={request.id}>
                            <div>
                              <span>{listing.neighborhood} · {listing.type}</span>
                              <h3>{listing.title}</h3>
                              <p>Tu as demandé si cette annonce est toujours disponible.</p>
                              {request.status !== 'pending' && (
                                <strong className={`availability-message availability-${request.status}`}>
                                  {request.status === 'available'
                                    ? `${listing.ownerName} a confirmé que cette annonce est toujours disponible.`
                                    : `${listing.ownerName} a indiqué que ce logement n’est plus disponible.`}
                                </strong>
                              )}
                              {request.status === 'available' && (
                                <PaymentPreparation listing={listing} />
                              )}
                            </div>
                            <span className="request-status">
                              {request.status === 'pending'
                                ? 'En attente de réponse'
                                : request.status === 'available'
                                  ? 'Disponible ✓'
                                  : 'Indisponible'}
                            </span>
                          </article>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="space-empty">
                      <h3>Tu n’as pas encore demandé de disponibilité.</h3>
                      <p>Depuis une annonce, clique sur « Demander si l’annonce est toujours disponible ».</p>
                      <button className="button button-outline" onClick={() => navigateToSection('annonces')}>Voir les logements</button>
                    </div>
                  )
                ) : (
                  requestedListings.length ? (
                  <div className="space-list">
                    {requestedListings.map((listing) => (
                      <article className="space-listing" key={listing.id}>
                        <img src={listing.image} alt="" />
                        <div className="space-listing-copy">
                          <span>{listing.neighborhood} · {listing.type}</span>
                          <h3>{listing.title}</h3>
                          <p>{formatMoney(listing.rent, listing.countryCode)} / mois</p>
                        </div>
                        <span className="request-status">Demande envoyée ✓</span>
                      </article>
                    ))}
                  </div>
                  ) : (
                    <div className="space-empty">
                      <h3>Tu n’as pas encore demandé de disponibilité.</h3>
                      <p>Ouvre une annonce et demande si le logement est toujours disponible.</p>
                      <button className="button button-outline" onClick={() => navigateToSection('annonces')}>Voir les logements</button>
                    </div>
                  )
                )
              ) : (
                receivedInterestRequests.length ? (
                  <div className="space-list">
                    {receivedInterestRequests.map((request) => {
                      const listing = listings.find((item) => item.id === request.listingId)
                      if (!listing) return null
                      return (
                        <article className="interest-request-card" key={request.id}>
                          <div>
                            <span>{listing.neighborhood} · {listing.type}</span>
                            <h3>{listing.title}</h3>
                            <p>
                              {request.requesterName} s’intéresse à votre annonce et demande si elle est toujours disponible.
                            </p>
                            {request.status !== 'pending' && (
                              <strong className={`availability-message availability-${request.status}`}>
                                {request.status === 'available'
                                  ? `${listing.ownerName} a confirmé que cette annonce est toujours disponible.`
                                  : `${listing.ownerName} a indiqué que ce logement n’est plus disponible.`}
                              </strong>
                            )}
                          </div>
                          {request.status === 'pending' ? (
                            <div className="interest-response-actions">
                              <button
                                className="button button-primary"
                                disabled={interestResponseId === request.id}
                                onClick={() => handleInterestResponse(request, true)}
                              >
                                OUI
                              </button>
                              <button
                                className="button button-outline"
                                disabled={interestResponseId === request.id}
                                onClick={() => handleInterestResponse(request, false)}
                              >
                                NON
                              </button>
                            </div>
                          ) : (
                            <span className="request-status">
                              {request.status === 'available' ? 'Disponible ✓' : 'Indisponible'}
                            </span>
                          )}
                        </article>
                      )
                    })}
                  </div>
                ) : (
                  <div className="space-empty">
                    <h3>Aucune demande de disponibilité reçue.</h3>
                    <p>Les personnes intéressées par tes annonces apparaîtront ici.</p>
                  </div>
                )
              )}
            </section>
          </section>
        ) : currentPage === 'legal' ? (
          <LegalPage onBack={resetPage} />
        ) : currentPage === 'listing' && selectedListing ? (
          <section className="listing-detail-page">
            <button className="back-link" onClick={() => navigateToSection('annonces')}>
              <span aria-hidden="true">←</span> Retour aux logements
            </button>
            <div className="listing-detail-layout">
              <div className="detail-visual">
                <img
                  className="detail-image"
                  src={selectedListingImages[selectedPhotoIndexForListing] ?? selectedListing.image}
                  alt={`${selectedListing.title} — photo ${selectedPhotoIndexForListing + 1}`}
                />
                {selectedListingImages.length > 1 && (
                  <>
                    <button
                      className="gallery-arrow gallery-arrow-previous"
                      type="button"
                      aria-label="Photo précédente"
                      onClick={() => setSelectedPhotoIndex((index) => (index - 1 + selectedListingImages.length) % selectedListingImages.length)}
                    >
                      ‹
                    </button>
                    <button
                      className="gallery-arrow gallery-arrow-next"
                      type="button"
                      aria-label="Photo suivante"
                      onClick={() => setSelectedPhotoIndex((index) => (index + 1) % selectedListingImages.length)}
                    >
                      ›
                    </button>
                    <span className="gallery-counter" aria-live="polite">
                      {selectedPhotoIndexForListing + 1} / {selectedListingImages.length}
                    </span>
                  </>
                )}
                <span className="listing-tag">{selectedListing.tag}</span>
              </div>
              <div className="detail-body">
                <span className="section-kicker">{selectedListing.neighborhood} · {getAfricanCountry(selectedListing.countryCode)?.nameFr}</span>
                <h1 id="detail-title">{selectedListing.title}</h1>
                <div className="listing-owner">
                  <span className="listing-owner-avatar">
                    {selectedListing.ownerAvatarUrl ? (
                      <img src={selectedListing.ownerAvatarUrl} alt="" />
                    ) : (
                      getInitials(selectedListing.ownerName)
                    )}
                  </span>
                  <span><small>Publié par</small>{selectedListing.ownerName}</span>
                </div>
                <div className="listing-meta detail-meta">
                  <span>{selectedListing.type}</span>
                  {selectedListing.bedrooms > 0 && <><i /><span>{selectedListing.bedrooms} {selectedListing.bedrooms === 1 ? 'chambre' : 'chambres'}</span></>}
                  <i /><span>{selectedListing.tag}</span>
                </div>
                <p className="detail-description">{selectedListing.description}</p>
                <div className="detail-costs">
                  <div><span>Loyer mensuel</span><strong>{formatMoney(selectedListing.rent, selectedListing.countryCode)}</strong></div>
                  <div><span>Part de l’annonceur (3/4)</span><strong>{formatMoney(selectedFees?.occupant ?? 0, selectedListing.countryCode)}</strong></div>
                  <div><span>Part de Yindzo (1/4)</span><strong>{formatMoney(selectedFees?.platform ?? 0, selectedListing.countryCode)}</strong></div>
                  <div className="total-cost"><span>Commission totale à prévoir par le preneur</span><strong>{formatMoney(selectedFees?.total ?? 0, selectedListing.countryCode)}</strong></div>
                </div>
                {selectedListing.availabilityStatus === 'available' && (
                  <p className="availability-message availability-available" role="status">
                    {selectedListing.ownerName} a confirmé que cette annonce est toujours disponible.
                  </p>
                )}
                {selectedListing.availabilityStatus === 'unavailable' && (
                  <p className="availability-message availability-unavailable" role="status">
                    {selectedListing.ownerName} a indiqué que ce logement n’est plus disponible.
                  </p>
                )}
                {selectedInterestRequest?.status === 'pending' && (
                  <p className="interest-notice" role="status">
                    Ta demande a été envoyée à l’annonceur. Tu verras sa réponse ici.
                  </p>
                )}
                {selectedInterestRequest?.status === 'available' && (
                  <PaymentPreparation listing={selectedListing} />
                )}
                <button
                  className="button button-primary interest-action"
                  disabled={
                    hasSentRequest(selectedListing.id) ||
                    myListingIds.includes(selectedListing.id) ||
                    selectedListing.availabilityStatus === 'unavailable' ||
                    interestSubmittingId === selectedListing.id
                  }
                  onClick={() => handleInterest(selectedListing)}
                >
                  {myListingIds.includes(selectedListing.id)
                    ? 'C’est ta propre annonce'
                    : selectedListing.availabilityStatus === 'unavailable'
                      ? 'Logement indisponible'
                      : hasSentRequest(selectedListing.id)
                        ? 'Demande envoyée ✓'
                        : interestSubmittingId === selectedListing.id
                          ? 'Envoi en cours...'
                          : 'Demander si l’annonce est toujours disponible'}
                  {!hasSentRequest(selectedListing.id) &&
                    !myListingIds.includes(selectedListing.id) &&
                    selectedListing.availabilityStatus !== 'unavailable' &&
                    interestSubmittingId !== selectedListing.id && <span>→</span>}
                </button>
                <p className="privacy-note">Pour ta sécurité, les coordonnées ne sont pas affichées. Sous {formatMoney(getCountryFeePolicy(selectedListing.countryCode).rentThreshold, selectedListing.countryCode)} de loyer mensuel, la commission est fixe à {formatMoney(getCountryFeePolicy(selectedListing.countryCode).fixedFee, selectedListing.countryCode)} ; sinon, elle représente 1/4 du loyer. Conversion au taux du {FEE_RATE_REFERENCE_DATE}, avec ajustement PPA si le niveau des prix dépasse de plus de 5 % celui du Congo.</p>
              </div>
            </div>
          </section>
        ) : currentPage === 'listing' ? (
          <section className="listing-detail-page">
            <button className="back-link" onClick={() => navigateToSection('annonces')}>
              <span aria-hidden="true">←</span> Retour aux logements
            </button>
            <p className="listing-status" role={listingsLoading ? 'status' : 'alert'}>
              {listingsLoading
                ? 'Chargement de cette annonce...'
                : listingLoadError || 'Cette annonce est introuvable ou n’est plus publiée.'}
            </p>
          </section>
        ) : currentPage === 'publish' ? (
          <section className="publish-page">
            <button className="back-link" onClick={() => navigateToSection('annonces')}>
              <span aria-hidden="true">←</span> Retour aux logements
            </button>
            <div className="publish-page-header">
              <span className="section-kicker">PARTAGE TON LOGEMENT</span>
              <h1 id="publish-title">Dépose ton annonce</h1>
              <p>Quelques détails pour aider la bonne personne à se projeter.</p>
              {hasSupabaseSettings && (
                <p className="listing-status">
                  {userId
                    ? 'Ton compte est connecté : cette annonce sera enregistrée et publiée sur Yindzo.'
                    : 'Crée un compte ou connecte-toi pour publier ton annonce.'}
                </p>
              )}
            </div>
            <form className="publish-form" onSubmit={handlePublish}>
              <label className="form-label">Titre de l’annonce<input name="title" required minLength={5} placeholder="Ex. Appartement lumineux à Cocody" /></label>
              <div className="form-row">
                <label className="form-label">Quartier / ville<input name="neighborhood" required placeholder="Ex. Angré, Cocody" /></label>
                <label className="form-label">Type de bien
                  <select
                    name="type"
                    value={draftType}
                    onChange={(event) => {
                      const nextType = event.currentTarget.value
                      if (isPropertyType(nextType)) {
                        setDraftType(nextType)
                        setDraftBedrooms(nextType === 'Local' ? 0 : draftType === 'Local' ? 2 : draftBedrooms)
                      }
                    }}
                  >
                    {propertyTypes.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
              </div>
              <label className="form-label">Pays de l’annonce
                <select
                  name="countryCode"
                  value={draftCountryCode}
                  onChange={(event) => setDraftCountryCode(event.target.value)}
                >
                  {AFRICAN_COUNTRIES.map((country) => (
                    <option key={country.code} value={country.code}>{country.nameFr}</option>
                  ))}
                </select>
                <small className="field-hint">Le pays proposé reprend ta priorité de recherche ; tu peux le modifier selon le logement.</small>
              </label>
              <div className="form-row">
                <label className="form-label">Loyer mensuel ({getCountryCurrencyCode(draftCountryCode)})
                  <input name="rent" type="number" required min="1" value={draftRent || ''} onChange={(event) => setDraftRent(Number(event.target.value))} placeholder={String(convertXofToLocalCurrency(50000, draftCountryCode))} />
                  <small className="field-hint">Exemple indicatif équivalent à 50 000 XOF au taux du {FEE_RATE_REFERENCE_DATE}, ajusté selon le niveau des prix PPA du pays.</small>
                </label>
                <label className="form-label">Nombre de chambres
                  <input
                    name="bedrooms"
                    type="number"
                    min={draftType === 'Local' ? 0 : 1}
                    required={draftType !== 'Local'}
                    value={draftBedrooms}
                    onChange={(event) => setDraftBedrooms(Number(event.target.value))}
                  />
                  {draftType === 'Local' && <small className="field-hint">Tu peux laisser 0 pour un local commercial.</small>}
                </label>
              </div>
              <label className="form-label">Description détaillée<textarea name="description" required minLength={15} rows={4} placeholder="Décris les pièces, les équipements, le quartier et la date de disponibilité..." /></label>
              <p className="description-guidance">
                N’indique aucun numéro de téléphone dans l’annonce. Ajoute le plus de détails possible : distance du goudron, présence du logeur, frais d’électricité et d’eau, équipements et date de disponibilité.
              </p>
              <label className="upload-field">
                <span className="upload-icon">＋</span>
                <span>
                  <strong>{draftPhotos.length ? `${draftPhotos.length} photo${draftPhotos.length > 1 ? 's' : ''} ajoutée${draftPhotos.length > 1 ? 's' : ''}` : 'Ajouter des photos'}</strong>
                  <small>JPG, PNG ou WebP · 5 Mo max par photo · jusqu’à 12 photos</small>
                </span>
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => {
                  const files = Array.from(event.currentTarget.files ?? [])
                  event.currentTarget.value = ''
                  if (!files.length) return
                  if (files.length > 12) {
                    setFormError('Tu peux sélectionner jusqu’à 12 photos par annonce.')
                    return
                  }
                  if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
                    setFormError('Les photos doivent être au format JPG, PNG ou WebP.')
                    return
                  }
                  if (files.some((file) => file.size > 5 * 1024 * 1024)) {
                    setFormError('Chaque photo ne peut pas dépasser 5 Mo.')
                    return
                  }
                  draftPhotosRef.current.forEach(({ previewUrl }) => {
                    URL.revokeObjectURL(previewUrl)
                    previewUrlsRef.current.delete(previewUrl)
                  })
                  const photos = files.map((file) => ({ file, previewUrl: URL.createObjectURL(file) }))
                  photos.forEach(({ previewUrl }) => previewUrlsRef.current.add(previewUrl))
                  replaceDraftPhotos(photos)
                  setFormError('')
                }} />
              </label>
              {draftPhotos.length > 0 && (
                <div className="upload-previews">
                  {draftPhotos.map(({ previewUrl, file }, index) => (
                    <div className="upload-preview-item" key={`${file.name}-${file.lastModified}-${index}`}>
                      <img src={previewUrl} alt={`Aperçu ${index + 1} : ${file.name}`} />
                      <button
                        type="button"
                        aria-label={`Retirer la photo ${index + 1}`}
                        onClick={() => {
                          URL.revokeObjectURL(previewUrl)
                          previewUrlsRef.current.delete(previewUrl)
                          replaceDraftPhotos(draftPhotos.filter((photo) => photo.previewUrl !== previewUrl))
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="payout-preview">
                <div><span>Commission payée par le preneur</span><strong>{formatMoney(draftFees?.total ?? 0, draftCountryCode)}</strong></div>
                <div><span>Ta part (3/4)</span><strong>{formatMoney(draftFees?.occupant ?? 0, draftCountryCode)}</strong></div>
                <div><span>Part de Yindzo (1/4)</span><strong>{formatMoney(draftFees?.platform ?? 0, draftCountryCode)}</strong></div>
                <small>Commission fixe de {formatMoney(draftFeePolicy.fixedFee, draftCountryCode)} pour un loyer inférieur à {formatMoney(draftFeePolicy.rentThreshold, draftCountryCode)} ; sinon, 1/4 du loyer. Conversion au taux du {FEE_RATE_REFERENCE_DATE}, avec ajustement PPA si le niveau des prix dépasse de plus de 5 % celui du Congo.</small>
              </div>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <button className="button button-primary modal-submit" type="submit" disabled={isPublishing || authLoading}>
                {isPublishing ? 'Publication en cours...' : 'Publier l’annonce'} {!isPublishing && <span>→</span>}
              </button>
            </form>
          </section>
        ) : null}
      </main>

      <footer className="footer">
        <a className="brand footer-brand" href="#accueil" onClick={resetPage}><span className="brand-mark" aria-hidden="true"><img src={logoSrc} alt="" /></span><span>Yindzo</span></a>
        <p>Un nouveau départ, en toute simplicité.</p>
        <span>© 2026 Yindzo</span>
        <a className="footer-legal-link" href="#mentions-legales" onClick={(event) => { event.preventDefault(); navigateToLegal() }}>
          Mentions légales · Privacy
        </a>
      </footer>

      {modal === 'account' && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null) }}>
          <section className="modal-card account-modal" role="dialog" aria-modal="true" aria-labelledby="account-title">
            <button className="modal-close" onClick={() => setModal(null)} aria-label="Fermer">×</button>
            <span className="section-kicker">BIENVENUE CHEZ YINDZO</span>
            <h2 id="account-title">{accountMode === 'signup' ? 'Créer mon compte' : 'Content de te revoir'}</h2>
            <p className="modal-intro">Un compte pour publier et suivre tes demandes d’intérêt.</p>
            <div className="account-tabs">
              <button className={accountMode === 'signup' ? 'chosen' : ''} onClick={() => { setAccountMode('signup'); setFormError('') }}>Inscription</button>
              <button className={accountMode === 'login' ? 'chosen' : ''} onClick={() => { setAccountMode('login'); setFormError('') }}>Connexion</button>
            </div>
            <form onSubmit={handleAccount}>
              {accountMode === 'signup' && <label className="form-label">Prénom<input name="firstName" required autoComplete="given-name" placeholder="Ton prénom" /></label>}
              <label className="form-label">Numéro de téléphone<input name="phone" type="tel" required autoComplete="tel" defaultValue={hasSupabaseSettings ? '+225' : ''} placeholder={hasSupabaseSettings ? '+2250700000000' : 'Ton numéro de téléphone'} /></label>
              <label className="form-label">Mot de passe<input name="password" type="password" required minLength={8} autoComplete={accountMode === 'signup' ? 'new-password' : 'current-password'} placeholder="8 caractères minimum" /></label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <button className="button button-primary modal-submit" type="submit" disabled={authSubmitting}>
                {authSubmitting ? 'Patiente un instant...' : accountMode === 'signup' ? 'Créer mon compte' : 'Me connecter'}
                {!authSubmitting && <span>→</span>}
              </button>
            </form>
            <p className="privacy-note">
              {hasSupabaseSettings
                ? 'Après l’inscription, tu seras connecté(e) automatiquement. Le téléphone doit être saisi au format international, par exemple +2250700000000.'
                : 'Tes coordonnées restent privées et ne sont pas affichées dans les annonces. Mode démonstration : aucun compte ni mot de passe n’est enregistré.'}
            </p>
          </section>
        </div>
      )}

    </div>
  )
}

export default App
