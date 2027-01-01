-- Gurugaman Smart Planner — Supabase Schema & RLS Policies
-- Run this SQL inside your Supabase Dashboard -> SQL Editor

-- 1. Real-time Community Bus Pulse reports (45-minute live window)
create table if not exists public.bus_pulse_reports (
  id uuid primary key default gen_random_uuid(),
  route_number text not null check (char_length(route_number) between 1 and 20),
  stop_name text not null check (char_length(stop_name) between 1 and 120),
  status_type text not null check (
    status_type in ('spotted', 'delayed', 'seats_available', 'crowded', 'ac_working')
  ),
  delay_minutes integer check (delay_minutes is null or (delay_minutes >= 0 and delay_minutes <= 180)),
  created_at timestamptz not null default now()
);

create index if not exists idx_bus_pulse_route_created
  on public.bus_pulse_reports (route_number, created_at desc);

create index if not exists idx_bus_pulse_created
  on public.bus_pulse_reports (created_at desc);

alter table public.bus_pulse_reports enable row level security;

-- Public can ONLY read live reports from the last 45 minutes
drop policy if exists "Read recent bus pulse reports" on public.bus_pulse_reports;
create policy "Read recent bus pulse reports"
  on public.bus_pulse_reports
  for select
  to anon, authenticated
  using (created_at > now() - interval '45 minutes');

-- Public can insert validated reports (no update or delete)
drop policy if exists "Insert validated bus pulse reports" on public.bus_pulse_reports;
create policy "Insert validated bus pulse reports"
  on public.bus_pulse_reports
  for insert
  to anon, authenticated
  with check (
    char_length(route_number) between 1 and 20
    and char_length(stop_name) between 1 and 120
    and status_type in ('spotted', 'delayed', 'seats_available', 'crowded', 'ac_working')
  );

-- Enable Supabase Realtime broadcasting on bus_pulse_reports
do $$
begin
  alter publication supabase_realtime add table public.bus_pulse_reports;
exception
  when duplicate_object then null;
end $$;

-- 2. Commuter Stop Feedback (boarding-side landmarks & timetable revisions)
create table if not exists public.stop_feedback (
  id uuid primary key default gen_random_uuid(),
  stop_id text not null check (char_length(stop_id) between 1 and 80),
  stop_name text not null check (char_length(stop_name) between 1 and 140),
  feedback_type text not null check (
    feedback_type in ('landmark', 'boarding_side', 'timetable_change', 'other')
  ),
  message text not null check (char_length(message) between 5 and 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_stop_feedback_stop_created
  on public.stop_feedback (stop_id, created_at desc);

alter table public.stop_feedback enable row level security;

drop policy if exists "Read stop feedback" on public.stop_feedback;
create policy "Read stop feedback"
  on public.stop_feedback
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Insert validated stop feedback" on public.stop_feedback;
create policy "Insert validated stop feedback"
  on public.stop_feedback
  for insert
  to anon, authenticated
  with check (
    char_length(stop_id) between 1 and 80
    and char_length(stop_name) between 1 and 140
    and char_length(message) between 5 and 500
    and feedback_type in ('landmark', 'boarding_side', 'timetable_change', 'other')
  );
