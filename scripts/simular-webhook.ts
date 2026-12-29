// Simula o toque do paciente em Confirmar/Cancelar, assinado como a Meta faria.
// Uso:
//   npm run sim:webhook -- <c|x> <UUID_DO_AGENDAMENTO> <TELEFONE_DO_PACIENTE> [URL]
//       c = Confirmar, x = Cancelar (toque no botão do template)
//   npm run sim:webhook -- status <WAMID> <sent|delivered|read|failed> [URL]
//       status de entrega de uma mensagem enviada (WAMID = coluna wa_message_id de `notificacao`)
// URL padrão: http://localhost:3000/api/whatsapp/webhook
// Requer WA_APP_SECRET no .env.local (qualquer valor serve em dev, desde que o servidor use o mesmo).
import { readFileSync } from 'node:fs'
import { assinar, montarEventoBotao, montarEventoStatus } from '../src/lib/wa-sim'

function segredo(): string | undefined {
  if (process.env.WA_APP_SECRET) return process.env.WA_APP_SECRET
  try {
    const linha = readFileSync('.env.local', 'utf8').split(/\r?\n/).find(l => l.startsWith('WA_APP_SECRET='))
    return linha?.slice('WA_APP_SECRET='.length).trim().replace(/^["']|["']$/g, '') || undefined
  } catch { return undefined }
}

async function enviar(raw: string, url: string, sec: string) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'x-hub-signature-256': assinar(raw, sec), 'content-type': 'application/json' },
    body: raw,
  })
  console.log(`HTTP ${r.status} ${await r.text()}`)
  if (r.status === 401) console.log('401 = o servidor usa outro WA_APP_SECRET (reinicie o npm run dev após editar o .env.local).')
}

async function main() {
  const args = process.argv.slice(2)
  const padrao = 'http://localhost:3000/api/whatsapp/webhook'
  const sec = segredo()
  if (!sec) {
    console.error('WA_APP_SECRET vazio no .env.local. Em dev, ponha qualquer texto e reinicie o npm run dev.')
    process.exit(1)
  }
  if (args[0] === 'status') {
    const [, wamid, status, url = padrao] = args
    if (!wamid || !['sent', 'delivered', 'read', 'failed'].includes(status)) {
      console.error('Uso: npm run sim:webhook -- status <WAMID> <sent|delivered|read|failed> [URL]'); process.exit(1)
    }
    return enviar(montarEventoStatus({ wamid, status: status as any }), url, sec)
  }
  const [acao, id, tel, url = padrao] = args
  if ((acao !== 'c' && acao !== 'x') || !id || !tel) {
    console.error('Uso: npm run sim:webhook -- <c|x> <UUID_DO_AGENDAMENTO> <TELEFONE_DO_PACIENTE> [URL]')
    process.exit(1)
  }
  if (!/^[0-9a-f-]{36}$/.test(id)) { console.error('UUID inválido.'); process.exit(1) }
  return enviar(montarEventoBotao({ acao, agendamentoId: id, from: tel.replace(/\D/g, '') }), url, sec)
}
main().catch(e => { console.error(e.message); process.exit(1) })
