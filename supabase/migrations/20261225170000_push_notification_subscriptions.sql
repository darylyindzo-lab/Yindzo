create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh_key text not null,
  auth_key text not null,
  notify_listing_interests boolean not null default true,
  notify_request_updates boolean not null default true,
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_id_idx
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant all on public.push_subscriptions to service_role;

create table public.push_notification_events (
  interest_id uuid not null references public.listing_interests (id) on delete cascade,
  event_type text not null check (event_type in ('request_created', 'availability_confirmed')),
  created_at timestamptz not null default now(),
  primary key (interest_id, event_type)
);

alter table public.push_notification_events enable row level security;
revoke all on public.push_notification_events from anon, authenticated;
grant all on public.push_notification_events to service_role;
