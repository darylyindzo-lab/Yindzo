import { createClient } from '@supabase/supabase-js'
import { getAfricanCountry } from './countries'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const supabaseConfigurationError =
  Boolean(supabaseUrl) !== Boolean(supabaseAnonKey)
    ? 'Renseigne à la fois VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env.local.'
    : ''

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)
export const hasSupabaseSettings = Boolean(supabaseUrl || supabaseAnonKey)

export const supabase =
  isSupabaseConfigured && supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null

export type NewListing = {
  userId: string
  title: string
  neighborhood: string
  type: 'Maison' | 'Appartement' | 'Local'
  bedrooms: number
  rent: number
  description: string
  countryCode: string
  imageFiles: File[]
}

export type InterestStatus = 'pending' | 'available' | 'unavailable'

export type InterestRequest = {
  id: string
  listingId: string
  requesterId: string
  ownerId: string
  requesterName: string
  status: InterestStatus
  createdAt: string
  respondedAt: string | null
}

export type PushSubscriptionDetails = {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

export type PushNotificationAction =
  | {
      action: 'subscribe'
      subscription: PushSubscriptionDetails
      preferences: {
        listingInterests: boolean
        requestUpdates: boolean
      }
    }
  | { action: 'unsubscribe'; endpoint: string }
  | { action: 'request_created' | 'availability_confirmed'; requestId: string }

type ListingRow = {
  id: string
  title: string
  neighborhood: string
  property_type: 'Maison' | 'Appartement' | 'Local'
  bedrooms: number
  rent: number
  description: string
  country_code: string
  image_url: string | null
  image_urls: string[]
  owner_name: string
  owner_avatar_path: string | null
  availability_status: 'unconfirmed' | 'available' | 'unavailable'
}

type InterestRequestRow = {
  id: string
  listing_id: string
  requester_id: string
  owner_id: string
  requester_name: string
  status: InterestStatus
  created_at: string
  responded_at: string | null
}

function isListingRow(value: unknown): value is ListingRow {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Record<string, unknown>
  return (
    typeof row.id === 'string' &&
    typeof row.title === 'string' &&
    typeof row.neighborhood === 'string' &&
    (row.property_type === 'Maison' ||
      row.property_type === 'Appartement' ||
      row.property_type === 'Local') &&
    typeof row.bedrooms === 'number' &&
    typeof row.rent === 'number' &&
    typeof row.description === 'string' &&
    typeof row.country_code === 'string' &&
    /^[A-Z]{2}$/.test(row.country_code) &&
    getAfricanCountry(row.country_code) !== null &&
    (typeof row.image_url === 'string' || row.image_url === null) &&
    Array.isArray(row.image_urls) &&
    row.image_urls.every((imageUrl) => typeof imageUrl === 'string') &&
    typeof row.owner_name === 'string' &&
    (typeof row.owner_avatar_path === 'string' || row.owner_avatar_path === null) &&
    (row.availability_status === 'unconfirmed' ||
      row.availability_status === 'available' ||
      row.availability_status === 'unavailable')
  )
}

function isInterestRequestRow(value: unknown): value is InterestRequestRow {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Record<string, unknown>
  return (
    typeof row.id === 'string' &&
    typeof row.listing_id === 'string' &&
    typeof row.requester_id === 'string' &&
    typeof row.owner_id === 'string' &&
    typeof row.requester_name === 'string' &&
    (row.status === 'pending' || row.status === 'available' || row.status === 'unavailable') &&
    typeof row.created_at === 'string' &&
    (typeof row.responded_at === 'string' || row.responded_at === null)
  )
}

function mapListing(row: ListingRow) {
  return {
    id: row.id,
    title: row.title,
    neighborhood: row.neighborhood,
    type: row.property_type,
    bedrooms: row.bedrooms,
    rent: row.rent,
    description: row.description,
    countryCode: row.country_code,
    image:
      row.image_urls[0] ??
      row.image_url ??
      'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=960&q=85',
    imageUrls: row.image_urls.length ? row.image_urls : row.image_url ? [row.image_url] : [],
    tag: 'Annonce publiée',
    ownerName: row.owner_name,
    ownerAvatarUrl: getProfilePhotoUrl(row.owner_avatar_path),
    availabilityStatus: row.availability_status,
  }
}

export function getProfilePhotoUrl(path: string | null | undefined) {
  if (!supabase || !path) return null
  return supabase.storage.from('profile-photos').getPublicUrl(path).data.publicUrl
}

function mapInterestRequest(row: InterestRequestRow): InterestRequest {
  return {
    id: row.id,
    listingId: row.listing_id,
    requesterId: row.requester_id,
    ownerId: row.owner_id,
    requesterName: row.requester_name,
    status: row.status,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
  }
}

export async function fetchPublishedListings() {
  if (!supabase) {
    throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
  }

  const { data, error } = await supabase
    .from('listings')
    .select('id, title, neighborhood, property_type, bedrooms, rent, description, country_code, image_url, image_urls, owner_name, owner_avatar_path, availability_status')
    .eq('status', 'published')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Impossible de charger les annonces depuis Supabase : ${error.message}`)
  }

  const rows: unknown = data
  if (!Array.isArray(rows) || !rows.every(isListingRow)) {
    throw new Error('Supabase a renvoyé des annonces avec un format inattendu.')
  }

  return rows.map(mapListing)
}

export async function fetchMyListings(userId: string) {
  if (!supabase) {
    throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
  }

  const { data, error } = await supabase
    .from('listings')
    .select('id, title, neighborhood, property_type, bedrooms, rent, description, country_code, image_url, image_urls, owner_name, owner_avatar_path, availability_status')
    .eq('user_id', userId)
    .eq('status', 'published')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Impossible de charger tes annonces : ${error.message}`)
  }

  const rows: unknown = data
  if (!Array.isArray(rows) || !rows.every(isListingRow)) {
    throw new Error('Supabase a renvoyé tes annonces avec un format inattendu.')
  }

  return rows.map(mapListing)
}

export async function publishListing(listing: NewListing) {
  if (!supabase) {
    throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
  }

  if (listing.imageFiles.length > 12) {
    throw new Error('Une annonce ne peut pas contenir plus de 12 photos.')
  }

  const storage = supabase.storage.from('listing-images')
  const uploadedPaths: string[] = []
  const imageUrls: string[] = []
  let imageUrl: string | null = null
  let publishedListing: unknown = null

  try {
    for (const imageFile of listing.imageFiles) {
      const safeFileName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, '-')
      const imagePath = `${listing.userId}/${crypto.randomUUID()}-${safeFileName}`
      const { error: uploadError } = await storage.upload(imagePath, imageFile, {
        cacheControl: '3600',
        contentType: imageFile.type,
        upsert: false,
      })

      if (uploadError) {
        throw new Error(`Impossible d’envoyer une photo : ${uploadError.message}`)
      }

      uploadedPaths.push(imagePath)
      imageUrls.push(storage.getPublicUrl(imagePath).data.publicUrl)
    }

    imageUrl = imageUrls[0] ?? null

    const { data, error } = await supabase
      .from('listings')
      .insert({
        user_id: listing.userId,
        title: listing.title,
        neighborhood: listing.neighborhood,
        property_type: listing.type,
        bedrooms: listing.bedrooms,
        rent: listing.rent,
        description: listing.description,
        country_code: listing.countryCode,
        image_url: imageUrl,
        image_urls: imageUrls,
      })
      .select('id, title, neighborhood, property_type, bedrooms, rent, description, country_code, image_url, image_urls, owner_name, owner_avatar_path, availability_status')
      .single()

    if (error) {
      throw new Error(`Impossible de publier l’annonce : ${error.message}`)
    }

    publishedListing = data
  } catch (error) {
    if (uploadedPaths.length) {
      const { error: cleanupError } = await storage.remove(uploadedPaths)
      if (cleanupError) {
        const originalMessage = error instanceof Error ? error.message : 'Erreur inconnue.'
        throw new Error(`${originalMessage} Le nettoyage des photos envoyées a aussi échoué : ${cleanupError.message}`)
      }
    }
    throw error
  }

  if (!isListingRow(publishedListing)) {
    throw new Error('Supabase a renvoyé une annonce publiée avec un format inattendu.')
  }

  return mapListing(publishedListing)
}

export async function syncMyListingAvatar() {
  if (!supabase) {
    throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
  }

  const { error } = await supabase.rpc('sync_my_listing_avatar')
  if (error) {
    throw new Error(`Impossible de mettre à jour la photo sur tes annonces : ${error.message}`)
  }
}

export async function deletePublishedListing(listingId: string, imageUrls: string[]) {
  if (!supabase || !supabaseUrl) {
    throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
  }

  const { data, error } = await supabase
    .from('listings')
    .delete()
    .eq('id', listingId)
    .select('id')
    .maybeSingle()

  if (error) {
    throw new Error(`Impossible de supprimer l’annonce : ${error.message}`)
  }
  if (!data) {
    throw new Error('Cette annonce est introuvable ou tu n’as pas le droit de la supprimer.')
  }

  const storagePrefix = `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/listing-images/`
  const imagePaths = [...new Set(
    imageUrls
      .filter((imageUrl) => imageUrl.startsWith(storagePrefix))
      .map((imageUrl) => imageUrl.slice(storagePrefix.length)),
  )]

  if (!imagePaths.length) return null

  const { error: storageError } = await supabase.storage.from('listing-images').remove(imagePaths)
  return storageError
    ? `L’annonce est supprimée, mais certaines photos n’ont pas pu être supprimées : ${storageError.message}`
    : null
}

export async function fetchInterestRequests(userId: string) {
  if (!supabase) {
    throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
  }

  const { data, error } = await supabase
    .from('listing_interests')
    .select('id, listing_id, requester_id, owner_id, requester_name, status, created_at, responded_at')
    .or(`requester_id.eq.${userId},owner_id.eq.${userId}`)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Impossible de charger les demandes d’intérêt : ${error.message}`)
  }

  const rows: unknown = data
  if (!Array.isArray(rows) || !rows.every(isInterestRequestRow)) {
    throw new Error('Supabase a renvoyé des demandes avec un format inattendu.')
  }

  return rows.map(mapInterestRequest)
}

export async function createInterestRequest(listingId: string) {
  if (!supabase) {
    throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
  }

  const { data, error } = await supabase
    .from('listing_interests')
    .insert({ listing_id: listingId })
    .select('id, listing_id, requester_id, owner_id, requester_name, status, created_at, responded_at')
    .single()

  if (error) {
    throw new Error(`Impossible d’envoyer la demande : ${error.message}`)
  }

  if (!isInterestRequestRow(data)) {
    throw new Error('Supabase a renvoyé une demande avec un format inattendu.')
  }

  return mapInterestRequest(data)
}

export async function respondToInterestRequest(requestId: string, available: boolean) {
  if (!supabase) {
    throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
  }

  const { error } = await supabase.rpc('respond_to_listing_interest', {
    p_request_id: requestId,
    p_available: available,
  })

  if (error) {
    throw new Error(`Impossible d’enregistrer la réponse : ${error.message}`)
  }
}

export async function sendPushNotificationAction(action: PushNotificationAction) {
  if (!supabase) {
    throw new Error(supabaseConfigurationError || 'La connexion Supabase n’est pas configurée.')
  }

  const { data, error } = await supabase.functions.invoke('push-notifications', {
    body: action,
  })
  if (error) {
    throw new Error(`Impossible de gérer les notifications push : ${error.message}`)
  }
  if (
    typeof data !== 'object' ||
    data === null ||
    data.success !== true
  ) {
    const message =
      typeof data === 'object' && data !== null && typeof data.error === 'string'
        ? data.error
        : 'Le serveur a renvoyé une réponse inattendue.'
    throw new Error(`Impossible de gérer les notifications push : ${message}`)
  }
}

export function subscribeToListingActivity(
  userId: string,
  onChange: () => void,
  onError: (message: string) => void,
) {
  if (!supabase) return null

  return supabase
    .channel(`listing-activity-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'listing_interests', filter: `owner_id=eq.${userId}` },
      onChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'listing_interests', filter: `requester_id=eq.${userId}` },
      onChange,
    )
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'listings' }, onChange)
    .subscribe((status, error) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        onError(`Les mises à jour en direct ne sont pas disponibles${error?.message ? ` : ${error.message}` : '.'}`)
      }
    })
}
