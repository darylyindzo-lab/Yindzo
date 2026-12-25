import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

type PushSubscriptionDetails = {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
}

const allowedOrigins = new Set([
  'https://darylyindzo-lab.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
) {
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  })
  if (origin && allowedOrigins.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Vary', 'Origin')
  }
  return new Response(JSON.stringify(body), { status, headers })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isSubscription(value: unknown): value is PushSubscriptionDetails {
  if (!isRecord(value) || typeof value.endpoint !== 'string' || !isRecord(value.keys)) {
    return false
  }
  return typeof value.keys.p256dh === 'string' && typeof value.keys.auth === 'string'
}

function isAllowedPushEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint)
    return url.protocol === 'https:' && (
      url.hostname === 'fcm.googleapis.com' ||
      url.hostname.endsWith('.push.services.mozilla.com') ||
      url.hostname === 'web.push.apple.com'
    )
  } catch {
    return false
  }
}

function cleanText(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback
  const cleaned = Array.from(value, (character) => {
    const code = character.charCodeAt(0)
    return code <= 31 || code === 127 ? ' ' : character
  }).join('').trim()
  return cleaned ? cleaned.slice(0, 100) : fallback
}

function getStatusCode(error: unknown) {
  if (
    typeof error === 'object' &&
    error !== null &&
    'statusCode' in error &&
    typeof error.statusCode === 'number'
  ) {
    return error.statusCode
  }
  return null
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  if (origin && !allowedOrigins.has(origin)) {
    return jsonResponse({ success: false, error: 'Origin not allowed.' }, 403, null)
  }
  if (request.method === 'OPTIONS') {
    return jsonResponse({ success: true }, 200, origin)
  }
  if (request.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed.' }, 405, origin)
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY')
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')
    const vapidSubject = Deno.env.get('VAPID_SUBJECT')

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ success: false, error: 'Push service is not configured.' }, 503, origin)
    }

    const authorization = request.headers.get('Authorization')
    if (!authorization) {
      return jsonResponse({ success: false, error: 'Authentication required.' }, 401, origin)
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    })
    const { data: userData, error: userError } = await userClient.auth.getUser()
    if (userError || !userData.user) {
      return jsonResponse({ success: false, error: 'Authentication required.' }, 401, origin)
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const body: unknown = await request.json()
    if (!isRecord(body) || typeof body.action !== 'string') {
      return jsonResponse({ success: false, error: 'Invalid request.' }, 400, origin)
    }

    if (body.action === 'subscribe') {
      if (
        !vapidPublicKey ||
        !vapidPrivateKey ||
        !vapidSubject ||
        !isSubscription(body.subscription) ||
        !isAllowedPushEndpoint(body.subscription.endpoint) ||
        !isRecord(body.preferences) ||
        typeof body.preferences.listingInterests !== 'boolean' ||
        typeof body.preferences.requestUpdates !== 'boolean'
      ) {
        return jsonResponse({ success: false, error: 'Invalid or incomplete push configuration.' }, 400, origin)
      }

      const { error: deleteError } = await admin
        .from('push_subscriptions')
        .delete()
        .eq('endpoint', body.subscription.endpoint)
      if (deleteError) throw deleteError

      const { error: insertError } = await admin.from('push_subscriptions').insert({
        endpoint: body.subscription.endpoint,
        user_id: userData.user.id,
        p256dh_key: body.subscription.keys.p256dh,
        auth_key: body.subscription.keys.auth,
        notify_listing_interests: body.preferences.listingInterests,
        notify_request_updates: body.preferences.requestUpdates,
      })
      if (insertError) throw insertError

      return jsonResponse({ success: true }, 200, origin)
    }

    if (body.action === 'unsubscribe') {
      if (typeof body.endpoint !== 'string' || !isAllowedPushEndpoint(body.endpoint)) {
        return jsonResponse({ success: false, error: 'Invalid push endpoint.' }, 400, origin)
      }

      const { error } = await admin
        .from('push_subscriptions')
        .delete()
        .eq('endpoint', body.endpoint)
        .eq('user_id', userData.user.id)
      if (error) throw error
      return jsonResponse({ success: true }, 200, origin)
    }

    if (
      (body.action !== 'request_created' && body.action !== 'availability_confirmed') ||
      typeof body.requestId !== 'string'
    ) {
      return jsonResponse({ success: false, error: 'Invalid notification action.' }, 400, origin)
    }

    if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
      return jsonResponse({ success: false, error: 'Push service is not configured.' }, 503, origin)
    }

    const { data: interest, error: interestError } = await admin
      .from('listing_interests')
      .select('id, listing_id, requester_id, owner_id, requester_name, status')
      .eq('id', body.requestId)
      .maybeSingle()
    if (interestError) throw interestError
    if (!interest) {
      return jsonResponse({ success: false, error: 'Request not found.' }, 404, origin)
    }

    const requestCreated = body.action === 'request_created'
    if (
      (requestCreated && interest.requester_id !== userData.user.id) ||
      (!requestCreated &&
        (interest.owner_id !== userData.user.id || interest.status !== 'available'))
    ) {
      return jsonResponse({ success: false, error: 'Not authorized for this notification.' }, 403, origin)
    }

    const recipientId = requestCreated ? interest.owner_id : interest.requester_id
    const preferenceColumn = requestCreated
      ? 'notify_listing_interests'
      : 'notify_request_updates'
    const { data: subscriptions, error: subscriptionsError } = await admin
      .from('push_subscriptions')
      .select('endpoint, p256dh_key, auth_key')
      .eq('user_id', recipientId)
      .eq(preferenceColumn, true)
    if (subscriptionsError) throw subscriptionsError
    if (!subscriptions.length) {
      return jsonResponse({ success: true, sent: 0 }, 200, origin)
    }

    const { data: listing, error: listingError } = await admin
      .from('listings')
      .select('id, title')
      .eq('id', interest.listing_id)
      .maybeSingle()
    if (listingError) throw listingError

    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey)
    const listingTitle = cleanText(listing?.title, 'un logement')
    const notification = requestCreated
      ? {
          title: 'Nouvelle demande sur Yindzo',
          body: `${cleanText(interest.requester_name, 'Une personne')} s’intéresse à « ${listingTitle} ».`,
          url: './#mon-espace',
          tag: `yindzo-interest-${interest.id}`,
        }
      : {
          title: 'Logement disponible sur Yindzo',
          body: `L’annonceur a confirmé que « ${listingTitle} » est disponible.`,
          url: `./#annonce-${interest.listing_id}`,
          tag: `yindzo-available-${interest.id}`,
        }

    const eventType = requestCreated ? 'request_created' : 'availability_confirmed'
    const { data: claimedEvent, error: claimError } = await admin
      .from('push_notification_events')
      .insert({ interest_id: interest.id, event_type: eventType })
      .select('interest_id')
      .maybeSingle()
    if (claimError) {
      if (claimError.code === '23505') {
        return jsonResponse({ success: true, sent: 0 }, 200, origin)
      }
      throw claimError
    }
    if (!claimedEvent) {
      return jsonResponse({ success: true, sent: 0 }, 200, origin)
    }

    let sent = 0
    let failed = false
    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh_key,
              auth: subscription.auth_key,
            },
          },
          JSON.stringify(notification),
        )
        sent += 1
      } catch (error) {
        const statusCode = getStatusCode(error)
        if (statusCode === 404 || statusCode === 410) {
          const { error: deleteError } = await admin
            .from('push_subscriptions')
            .delete()
            .eq('endpoint', subscription.endpoint)
          if (deleteError) {
            console.error('Could not remove expired push subscription:', deleteError)
            failed = true
          }
        } else {
          console.error('Could not send push notification:', error)
          failed = true
        }
      }
    }

    if (failed) {
      if (sent === 0) {
        const { error: releaseError } = await admin
          .from('push_notification_events')
          .delete()
          .eq('interest_id', interest.id)
          .eq('event_type', eventType)
        if (releaseError) {
          console.error('Could not release failed push notification event:', releaseError)
        }
      }
      return jsonResponse(
        { success: false, error: 'Some push notifications could not be delivered.' },
        502,
        origin,
      )
    }
    return jsonResponse({ success: true, sent }, 200, origin)
  } catch (error) {
    console.error('Push notifications function failed:', error)
    return jsonResponse(
      { success: false, error: 'Push notification request failed.' },
      500,
      origin,
    )
  }
})
