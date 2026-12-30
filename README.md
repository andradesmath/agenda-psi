# agenda-psi — agenda + prontuário com confirmação por WhatsApp

Next.js 16 (App Router) + Supabase (Postgres, Auth, RLS) + Vercel + WhatsApp Cloud API oficial. Uso: 1 psicólogo.

## O que faz
- **Agenda**: criar sessão, mudar status (pendente, confirmado, realizado, faltou, cancelado), enviar lembrete manual.
- **Pacientes e prontuário**: evolução cifrada (AES-256-GCM) no app, append-only, trilha de auditoria de leitura.
- **Pedido de confirmação por WhatsApp** (template com botões Confirmar/Cancelar), em até 3 momentos para sessão ainda **pendente**: ao agendar, 24h antes e um 2º lembrete (padrão 3h antes). Quem confirma ou cancela não recebe mais nada. Opções em Configurações.
- **Status de entrega** na Agenda: enviado, entregue, lido ou **falhou** (com o motivo da Meta), via webhook de status.
- **Webhook**: toque no botão atualiza o status e responde "Agenda confirmada!" / "Agenda cancelada com sucesso!".
- **Quem agenda é a psicóloga**: o paciente não tem página de agendamento; só recebe os pedidos de confirmação e lembretes por WhatsApp. Anti-overbooking garantido pelo banco.

## Subir (ordem)
1. **Supabase** > SQL Editor: rodar `supabase/schema.sql` inteiro.
   Authentication > Providers/Settings: desligar *Allow new users to sign up*. Authentication > Users > *Add user* (seu e-mail e senha).
2. **Local**: `cp .env.example .env.local`, preencher, `npm i`, `npm test`, `npm run dev`.
   Gerar segredos: `openssl rand -base64 32` (EVOLUCAO_KEY), `openssl rand -hex 24` (CRON_SECRET). **Backup do EVOLUCAO_KEY em gerenciador de senhas**: perdeu a chave, perdeu o prontuário.
3. **Vercel**: importar o repositório, colar as variáveis do `.env.example`, deploy.
4. **Configurações** (no app): duração da sessão e lembretes.
5. **Meta (WhatsApp)**: app Business > WhatsApp > número de teste ou real. Criar usuário do sistema e token permanente (`WA_ACCESS_TOKEN`). Copiar `WA_PHONE_NUMBER_ID` e o App Secret (`WA_APP_SECRET`).
   - **Template** `confirmacao_agenda`, categoria *Utility*, idioma pt_BR. Corpo (3 variáveis; nome e título da profissional são texto fixo):
     ```
     Olá, {{1}}! Seu agendamento com Gilma Chaves, Psicoterapeuta EMDR e Brainspotting e Especialista em Saúde Mental, CRP 03/13116, precisa de confirmação:

     Data: {{2}}
     Hora: {{3}}

     Por gentileza, confirme esse horário.
     ```
     Botões: *Quick reply* "Confirmar" e *Quick reply* "Cancelar". Aguardar aprovação.
   - **Webhook**: URL `https://SEU_DOMINIO/api/whatsapp/webhook`, verify token = `WA_VERIFY_TOKEN`, assinar o campo `messages`.
6. **Cron horário** (Vercel Hobby só permite cron diário, o que perde sessões com janela de 24h; por isso não há `vercel.json`).
   Supabase > Database > Extensions: habilitar `pg_cron` e `pg_net`. SQL Editor:
   ```sql
   select cron.schedule('lembretes-hora', '0 * * * *', $$
     select net.http_get(
       url := 'https://SEU_DOMINIO/api/cron/lembretes',
       headers := '{"Authorization": "Bearer SEU_CRON_SECRET"}'::jsonb
     );
   $$);
   ```
   Remover: `select cron.unschedule('lembretes-hora');`

## Fluxo das mensagens (regras em `src/lib/lembretes.ts`, testadas)
| Momento | Tipo | Regra |
|---|---|---|
| Ao criar a sessão (manual) | `confirmacao` | Se *Pedir confirmação ao agendar* estiver ligado, há consentimento e faltam mais de 30 min |
| Até 24h antes (cron horário) | `lembrete` | Só se ainda pendente; adiado 12h se o pedido ao agendar acabou de sair |
| N h antes (padrão 3; 0 desliga) | `lembrete2` | Só se ainda pendente e se passaram ≥2h do pedido anterior |
Botão "Enviar lembrete" na Agenda = envio manual (reenvia mesmo se já saiu).
**Status de entrega:** a API da Meta só responde "aceitei". Falhas (ex.: 130497, país restrito) chegam depois no webhook (`statuses`, mesmo campo `messages`) e aparecem na Agenda. Falha de entrega **não** reenvia sozinha; use "Abrir no WhatsApp".

## Migração (banco já criado)
Rodar `supabase/migrations/2026-12-29_status_e_lembretes.sql` no SQL Editor (seguro repetir). Banco novo: `schema.sql` já inclui tudo.

## Desenvolver sem WhatsApp real
- **`WA_DRY_RUN=1`** no `.env.local` (reiniciar o `npm run dev`): "Enviar lembrete" e o cron **não chamam a Meta**; a mensagem que sairia aparece no terminal. Nada é marcado como enviado. Em produção o log omite nome e telefone. Para envio real: `WA_DRY_RUN=0`.
- **Simular o toque do paciente** (webhook assinado como a Meta faria):
  ```
  npm run sim:webhook -- c <UUID_DO_AGENDAMENTO> <TELEFONE_DO_PACIENTE>   # Confirmar
  npm run sim:webhook -- x <UUID_DO_AGENDAMENTO> <TELEFONE_DO_PACIENTE>   # Cancelar
  ```
  Exige `WA_APP_SECRET` no `.env.local` (em dev vale qualquer texto) e o servidor rodando. O status muda no banco; a resposta em texto aparece no terminal (com `WA_DRY_RUN=1`). O UUID está na tabela `agendamento` do Supabase.
- **Simular status de entrega**: `npm run sim:webhook -- status <WAMID> <sent|delivered|read|failed>`. O WAMID está em `notificacao.wa_message_id` (só existe com envio real, não em `WA_DRY_RUN`).
- **Botão "Abrir no WhatsApp"** na Agenda: abre o WhatsApp da psicóloga com a mensagem pronta (sem API da Meta, sem botões; o paciente responde em texto e a atualização de status é manual). Só aparece para sessão pendente de paciente com consentimento.

## Testes
- Unitários (slots, telefone, cripto): `npm test`.
- Webhook, assinatura inválida deve dar 401: `curl -i -X POST $URL/api/whatsapp/webhook -d '{}'`
- Webhook, simular toque em "Cancelar" (use o UUID de um agendamento pendente e o telefone do paciente):
  ```
  BODY='{"entry":[{"changes":[{"value":{"messages":[{"id":"wamid.TESTE1","from":"5575999998888","type":"button","button":{"payload":"x:<UUID_DO_AGENDAMENTO>","text":"Cancelar"}}]}}]}]}'
  SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WA_APP_SECRET" | sed 's/^.* //')
  curl -i -X POST $URL/api/whatsapp/webhook -H "x-hub-signature-256: sha256=$SIG" -d "$BODY"
  ```
  Reenviar o mesmo `id` é ignorado (idempotência). O envio da resposta exige credenciais reais.
- Cron: `curl -H "Authorization: Bearer $CRON_SECRET" $URL/api/cron/lembretes`
- Conflito: 2 sessões ativas no mesmo horário, o banco rejeita (`EXCLUDE`); a UI mostra "Conflito".

## Decisões e trade-offs
| Decisão | Por quê | Custo |
|---|---|---|
| Evolução cifrada no app (não no banco) | Dump do Postgres não expõe prontuário | Sem busca por texto; chave perdida = dado perdido |
| Evolução append-only (sem update/delete) | Integridade do registro; correção por adendo | Erro de digitação vira novo registro |
| `EXCLUDE USING gist` no banco | Anti-overbooking correto sob concorrência | Exige extensão `btree_gist` |
| Payload do botão = id do agendamento | Sem ambiguidade; sem parsing de texto livre | Id viaja no WhatsApp (UUID, sem dado pessoal) |
| Compara só os 8 últimos dígitos do telefone | Números BR antigos chegam sem o 9º dígito | Colisão teórica (mesmo DDD é implícito) |
| Fuso fixo UTC-3 | Brasil sem horário de verão desde 2019 | Se voltar o DST, trocar por lib de timezone |

## Limites conhecidos (não resolvidos)
- Página pública **não verifica posse do telefone** (sem OTP): alguém pode cadastrar o número de terceiro com consentimento marcado. Mitigação atual: honeypot + limite de 2 sessões futuras por telefone. Próximo passo: OTP por WhatsApp.
- Sem bloqueios pontuais (férias, feriados): hoje só pela grade semanal.
- Sem export/relatório de prontuário, sem anexos, sem cobrança.
- Normas do CFP (registro documental, guarda mínima) e LGPD: **validar com a norma vigente** antes de operar com pacientes reais; este código não é parecer jurídico.
- Template e preços do WhatsApp: confirmar na documentação atual da Meta.
