-- Rode UMA vez no SQL Editor do Supabase (banco que já existe). Seguro de repetir (if not exists).
-- 1) Status de entrega da mensagem (a Meta avisa por webhook: sent/delivered/read/failed).
alter table public.notificacao
  add column if not exists status    text,            -- enviado | entregue | lido | falhou
  add column if not exists status_em timestamptz;
create index if not exists notificacao_wamid_idx on public.notificacao (wa_message_id);

-- 2) Um marcador por tipo de pedido de confirmação.
--    confirmacao_enviada_em = pedido ao AGENDAR (passa a ter esse sentido);
--    lembrete_enviado_em    = lembrete de 24h (ou o botão "Enviar lembrete");
--    lembrete2_enviado_em   = 2º lembrete (horas antes configuráveis).
alter table public.agendamento
  add column if not exists lembrete_enviado_em  timestamptz,
  add column if not exists lembrete2_enviado_em timestamptz;

-- Migra o sentido antigo (confirmacao_enviada_em era o lembrete de 24h) só uma vez:
-- linhas que ainda não têm lembrete_enviado_em e já tinham confirmacao_enviada_em.
update public.agendamento
   set lembrete_enviado_em = confirmacao_enviada_em,
       confirmacao_enviada_em = null
 where confirmacao_enviada_em is not null and lembrete_enviado_em is null;

-- 3) Opções na tela Configurações.
alter table public.config
  add column if not exists confirmar_ao_agendar boolean not null default true,
  add column if not exists lembrete2_horas      int not null default 3
    check (lembrete2_horas between 0 and 24);       -- 0 = desliga o 2º lembrete
