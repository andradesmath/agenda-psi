-- =====================================================================
-- agenda-psi: schema (1 usuário = 1 psicólogo). Rode inteiro no SQL Editor.
-- Toda tabela clínica tem `owner` (= auth.uid()) e RLS "só o dono vê".
-- O service role (webhook, cron, página pública) ignora RLS por design.
-- =====================================================================

create extension if not exists btree_gist;   -- p/ exclusion constraint

create type status_agendamento as enum
  ('pendente', 'confirmado', 'cancelado', 'realizado', 'faltou');

-- Preferências da agenda (1 linha por usuário).
create table public.config (
  owner            uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  duracao_min      int not null default 50 check (duracao_min between 10 and 240),
  antecedencia_min int not null default 120 check (antecedencia_min >= 0),  -- mínimo p/ marcar pelo link
  confirmar_ao_agendar boolean not null default true,       -- pede confirmação por WhatsApp ao criar a sessão
  lembrete2_horas  int not null default 3 check (lembrete2_horas between 0 and 24)  -- 2º lembrete; 0 = desliga
);

create table public.disponibilidade (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dia_semana  smallint not null check (dia_semana between 0 and 6),        -- 0 = domingo
  hora_inicio time not null,
  hora_fim    time not null,
  check (hora_fim > hora_inicio)
);

create table public.paciente (
  id                     uuid primary key default gen_random_uuid(),
  owner                  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome                   text not null,
  telefone               text not null,          -- só dígitos, com 55
  email                  text,
  consentimento_whatsapp boolean not null default false,
  consentimento_em       timestamptz,
  ativo                  boolean not null default true,
  created_at             timestamptz not null default now(),
  unique (owner, telefone)
);

create table public.agendamento (
  id                      uuid primary key default gen_random_uuid(),
  owner                   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  paciente_id             uuid not null references public.paciente(id) on delete restrict,
  inicio                  timestamptz not null,
  fim                     timestamptz not null,
  status                  status_agendamento not null default 'pendente',
  origem                  text not null default 'manual',     -- manual | link
  confirmacao_enviada_em  timestamptz,   -- pedido de confirmação feito ao AGENDAR
  lembrete_enviado_em     timestamptz,   -- lembrete de 24h (ou botão "Enviar lembrete")
  lembrete2_enviado_em    timestamptz,   -- 2º lembrete (config.lembrete2_horas antes)
  respondido_em           timestamptz,
  created_at              timestamptz not null default now(),
  check (fim > inicio),
  -- Anti-overbooking garantido pelo BANCO (vale sob concorrência e p/ qualquer origem).
  -- Intervalo [) => sessões coladas não conflitam.
  constraint agendamento_sem_conflito exclude using gist (
    owner with =,
    tstzrange(inicio, fim) with &&
  ) where (status in ('pendente', 'confirmado'))
);
create index agendamento_owner_inicio_idx on public.agendamento (owner, inicio);

create table public.notificacao (
  id             uuid primary key default gen_random_uuid(),
  owner          uuid not null references auth.users(id) on delete cascade,
  agendamento_id uuid references public.agendamento(id) on delete set null,
  tipo           text not null,                -- confirmacao | lembrete | lembrete2 | resposta
  wa_message_id  text,
  status         text,                         -- enviado | entregue | lido | falhou (webhook de status da Meta)
  status_em      timestamptz,
  erro           text,
  created_at     timestamptz not null default now()
);
create index notificacao_wamid_idx on public.notificacao (wa_message_id);

-- Idempotência do webhook: a Meta reenvia eventos; o mesmo wamid nunca roda 2x.
create table public.wa_evento (
  wa_message_id text primary key,
  created_at    timestamptz not null default now()
);

-- Prontuário: texto cifrado (AES-256-GCM) na aplicação. Append-only.
create table public.evolucao (
  id               uuid primary key default gen_random_uuid(),
  owner            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  paciente_id      uuid not null references public.paciente(id) on delete restrict,
  agendamento_id   uuid references public.agendamento(id) on delete set null,
  conteudo_cifrado text not null,
  created_at       timestamptz not null default now()
);
create index evolucao_paciente_idx on public.evolucao (paciente_id, created_at desc);

create table public.audit_log (
  id          bigint generated always as identity primary key,
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  acao        text not null,
  entidade    text not null,
  entidade_id uuid,
  created_at  timestamptz not null default now()
);

-- ============================ RLS ====================================
do $$
declare t text;
begin
  foreach t in array array['config','disponibilidade','paciente','agendamento','notificacao']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for all using (owner = auth.uid()) with check (owner = auth.uid())',
      t || '_dono', t);
  end loop;
end $$;

-- wa_evento: RLS ligada e SEM policy = só o service role acessa.
alter table public.wa_evento enable row level security;

-- Prontuário e auditoria: só select + insert (sem update/delete pela API).
-- Correção clínica = nova evolução (adendo); histórico preservado.
alter table public.evolucao enable row level security;
create policy evolucao_select on public.evolucao for select using (owner = auth.uid());
create policy evolucao_insert on public.evolucao for insert with check (owner = auth.uid());

alter table public.audit_log enable row level security;
create policy audit_select on public.audit_log for select using (owner = auth.uid());
create policy audit_insert on public.audit_log for insert with check (owner = auth.uid());

-- ============================ GRANTS =================================
-- Projetos Supabase mais novos NÃO concedem acesso automático às tabelas do schema public
-- (sem GRANT => "permission denied for table X", erro 42501, antes mesmo da RLS).
-- Menor privilégio: o usuário logado (authenticated) só faz o que o app precisa;
-- o anon (visitante) não acessa tabela nenhuma (a página pública usa o service_role no servidor).
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete
  on public.config, public.disponibilidade, public.paciente, public.agendamento, public.notificacao
  to authenticated;
grant select, insert on public.evolucao, public.audit_log to authenticated;   -- append-only

grant all on all tables in schema public to service_role;       -- webhook, cron, /agendar
grant all on all sequences in schema public to service_role;
