import { admin } from '@/lib/supabase-admin'
import { assinaturaValida, enviarTexto } from '@/lib/whatsapp'
import { descreverErro, mapearStatusMeta, proximoStatus } from '@/lib/lembretes'

export const runtime = 'nodejs'

// GET: handshake de verificação quando você cadastra a URL no painel da Meta.
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams
  // trim: valor colado no painel com espaço ou quebra de linha (CRLF do Windows) não pode invalidar o handshake.
  const esperado = (process.env.WA_VERIFY_TOKEN ?? '').trim()
  const recebido = (p.get('hub.verify_token') ?? '').trim()
  if (p.get('hub.mode') === 'subscribe' && esperado !== '' && recebido === esperado) {
    return new Response(p.get('hub.challenge') ?? '', { status: 200 })
  }
  // Diagnóstico sem expor segredo: só tamanhos.
  console.warn('webhook GET recusado', { modo: p.get('hub.mode'), tamanhoRecebido: recebido.length, tamanhoConfigurado: esperado.length })
  return new Response('forbidden', { status: 403 })
}

// POST: eventos. Ler o corpo como TEXTO (a assinatura é sobre os bytes originais).
export async function POST(req: Request) {
  const raw = await req.text()
  if (!assinaturaValida(raw, req.headers.get('x-hub-signature-256'))) {
    return new Response('assinatura inválida', { status: 401 })
  }
  const body = JSON.parse(raw)
  try {
    for (const entry of body.entry ?? [])
      for (const ch of entry.changes ?? []) {
        for (const msg of ch.value?.messages ?? []) await tratar(msg)
        for (const st of ch.value?.statuses ?? []) await tratarStatus(st)
      }
  } catch (e) {
    // Erro nosso: logar, mas responder 200 p/ a Meta não reenviar em loop.
    console.error('webhook', e)
  }
  return new Response('ok', { status: 200 }) // await acima: em serverless, o que roda após a resposta pode ser morto
}

// Status de entrega (sent/delivered/read/failed) de uma mensagem NOSSA. A API da Meta só diz "aceitei";
// falhas como 130497 (país restrito) chegam aqui, depois. Eventos vêm repetidos e fora de ordem:
// proximoStatus() só avança. Se o evento chegar antes de gravarmos a notificação, é ignorado
// e o próximo (entregue/lido) corrige.
async function tratarStatus(st: any) {
  const novo = mapearStatusMeta(st?.status)
  if (!novo || !st?.id) return
  const { data: n } = await admin.from('notificacao').select('id, status').eq('wa_message_id', st.id).maybeSingle()
  if (!n) return
  const status = proximoStatus(n.status, novo)
  if (status === n.status && novo !== 'falhou') return
  const t = Number(st.timestamp) * 1000
  const patch: Record<string, unknown> = {
    status, status_em: (Number.isFinite(t) && t > 0 ? new Date(t) : new Date()).toISOString(),
  }
  if (status === 'falhou') patch.erro = descreverErro(st.errors)
  await admin.from('notificacao').update(patch).eq('id', n.id)
}

async function tratar(msg: any) {
  // 1) Idempotência: mesmo wamid duas vezes = ignora.
  const { error: dup } = await admin.from('wa_evento').insert({ wa_message_id: msg.id })
  if (dup) return // 23505 = já processado

  // 2) Extrai o payload do botão. Template quick reply chega como type 'button';
  //    botões de mensagem interativa (não-template) chegam como 'interactive'.
  const payload: string | undefined =
    msg.type === 'button' ? msg.button?.payload : msg.interactive?.button_reply?.id
  const m = payload?.match(/^(c|x):([0-9a-f-]{36})$/)
  if (!m) return // texto livre / outra coisa: fora do escopo do MVP
  const [, acao, id] = m

  const { data: ag } = await admin
    .from('agendamento')
    .select('id, owner, inicio, paciente:paciente_id(telefone)')
    .eq('id', id)
    .single()
  if (!ag) return

  // 3) Confere remetente. Atenção: números BR antigos chegam SEM o 9º dígito,
  //    por isso compara só os 8 últimos dígitos.
  const tel = (ag.paciente as any).telefone as string
  if (msg.from.slice(-8) !== tel.slice(-8)) return

  // 4) Transição de estado atômica e condicional (UPDATE ... WHERE status IN ...).
  //    Dois toques seguidos ou toque após a sessão não corrompem o estado.
  const agora = new Date().toISOString()
  const q = admin.from('agendamento').update({
    status: acao === 'c' ? 'confirmado' : 'cancelado',
    respondido_em: agora,
  }).eq('id', id).gt('inicio', agora)
  const { data: alterado } = await (acao === 'c'
    ? q.eq('status', 'pendente')
    : q.in('status', ['pendente', 'confirmado'])
  ).select('id')

  // 5) Resposta em texto livre (janela de 24h aberta pelo toque do paciente).
  let texto: string
  if (!alterado?.length) texto = 'Esse agendamento já foi atualizado ou não está mais disponível.'
  else if (acao === 'c') texto = 'Agenda confirmada!'
  else texto = 'Agenda cancelada com sucesso!'
  const wamid = await enviarTexto(msg.from, texto)
  await admin.from('notificacao').insert({
    owner: ag.owner, agendamento_id: id, tipo: 'resposta', wa_message_id: wamid,
  })
}
