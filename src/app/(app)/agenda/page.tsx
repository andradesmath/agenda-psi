import Link from 'next/link'
import { exigirUsuario } from '@/lib/supabase-server'
import { dataISO, fmtHora, rotuloDia } from '@/lib/format'
import { linkWhatsApp, textoLembrete } from '@/lib/wame'
import { rotuloEntrega } from '@/lib/lembretes'
import { SubmitButton } from '@/components/SubmitButton'
import { criarAgendamento, mudarStatus, lembreteAgora } from './actions'

export const dynamic = 'force-dynamic'

function Botao({ id, status, rotulo, classe = 'sec mini', confirmar }:
  { id: string; status: string; rotulo: string; classe?: string; confirmar?: string }) {
  return (
    <form action={mudarStatus} className="inline">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton className={classe} confirmar={confirmar}>{rotulo}</SubmitButton>
    </form>
  )
}

// Último pedido de confirmação enviado (ignora as respostas do paciente).
function ultimoEnvio(ns?: any[]) {
  return (ns ?? []).filter((n) => n.tipo !== 'resposta')
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0]
}

const FILTROS = [
  { k: 'todas', r: 'Todas' },
  { k: 'pendentes', r: 'Pendentes' },
  { k: 'falhas', r: 'Com falha de envio' },
]

export default async function Agenda(props: { searchParams: Promise<{ erro?: string; ok?: string; f?: string }> }) {
  const searchParams = await props.searchParams
  const { sb } = await exigirUsuario()
  const filtro = FILTROS.some((x) => x.k === searchParams.f) ? searchParams.f! : 'todas'
  // Início de hoje no fuso do consultório (não do servidor, que roda em UTC).
  const hojeISO = dataISO(new Date())
  const hoje0 = new Date(`${hojeISO}T00:00:00-03:00`).toISOString()

  const [{ data: pacientes }, { data: ags }] = await Promise.all([
    sb.from('paciente').select('id, nome').eq('ativo', true).order('nome'),
    sb.from('agendamento')
      .select('id, inicio, status, paciente:paciente_id(nome, telefone, consentimento_whatsapp), notificacao(tipo, status, erro, created_at)')
      .gte('inicio', hoje0).order('inicio').limit(200),
  ])

  const todas = (ags ?? []).map((a: any) => {
    const ult = ultimoEnvio(a.notificacao)
    const entrega = ult ? { ...rotuloEntrega(ult), erro: ult.erro as string | null } : null
    return { ...a, entrega }
  })
  const nHoje = todas.filter((a) => dataISO(new Date(a.inicio)) === hojeISO && a.status !== 'cancelado').length
  const nPend = todas.filter((a) => a.status === 'pendente').length
  const nFalha = todas.filter((a) => a.status === 'pendente' && a.entrega?.classe === 'wa-falhou').length

  const visiveis = todas.filter((a) =>
    filtro === 'pendentes' ? a.status === 'pendente'
      : filtro === 'falhas' ? a.status === 'pendente' && a.entrega?.classe === 'wa-falhou'
      : true)

  // Agrupa por dia (o select já vem ordenado por início).
  const grupos = new Map<string, any[]>()
  for (const a of visiveis) {
    const k = dataISO(new Date(a.inicio))
    grupos.set(k, [...(grupos.get(k) ?? []), a])
  }

  return (
    <>
      <div className="pagehead">
        <h1>Agenda</h1>
      </div>

      {searchParams.erro && <p className="erro" role="alert">{searchParams.erro}</p>}
      {searchParams.ok && <p className="ok" role="status">{searchParams.ok}</p>}

      <div className="resumo">
        <div><b>{nHoje}</b><span>Sessões hoje</span></div>
        <div><b>{nPend}</b><span>Aguardando confirmação</span></div>
        <div className={nFalha ? 'alerta' : ''}><b>{nFalha}</b><span>Falhas de envio</span></div>
      </div>

      <details className="novo" open={!todas.length || undefined}>
        <summary>+ Novo agendamento</summary>
        <form action={criarAgendamento} className="row card">
          <label>Paciente
            <select name="paciente_id" required>
              <option value="">Selecione…</option>
              {(pacientes ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </label>
          <label>Data e hora <input type="datetime-local" name="inicio" required /></label>
          <SubmitButton aguarde="Agendando…">Agendar</SubmitButton>
          {!pacientes?.length && <span className="mut">Cadastre um paciente primeiro (aba Pacientes).</span>}
        </form>
      </details>

      <div className="filtros" role="group" aria-label="Filtrar sessões">
        {FILTROS.map((x) => (
          <Link key={x.k} href={x.k === 'todas' ? '/agenda' : `/agenda?f=${x.k}`} aria-current={filtro === x.k ? 'true' : undefined}>{x.r}</Link>
        ))}
      </div>

      {[...grupos.entries()].map(([dia, itens]) => (
        <section key={dia}>
          <h2 className={`dia ${dia === hojeISO ? 'hoje' : ''}`}>{rotuloDia(itens[0].inicio, hojeISO)}</h2>
          <ul className="lista">
            {itens.map((a: any) => {
              // Atalho manual (sem API da Meta): abre o WhatsApp da psicóloga com o texto pronto.
              const pendente = a.status === 'pendente'
              const wa = pendente && a.paciente?.consentimento_whatsapp
                ? linkWhatsApp(a.paciente.telefone, textoLembrete({
                    paciente: a.paciente.nome,
                    profissional: process.env.PROFISSIONAL_NOME ?? 'seu(sua) psicólogo(a)',
                    inicio: new Date(a.inicio),
                  }))
                : null
              const falhou = a.entrega?.classe === 'wa-falhou'
              return (
                <li key={a.id} className={`sessao ${a.status}`}>
                  <div className="hora">{fmtHora(a.inicio)}</div>
                  <div>
                    <div className="nome">{a.paciente?.nome}</div>
                    <div className="tags">
                      <span className={`tag ${a.status}`}>{a.status}</span>
                      {a.entrega && <span className={`tag ${a.entrega.classe}`} title={a.entrega.erro ?? ''}>{a.entrega.texto}</span>}
                    </div>
                  </div>
                  <div className="acoes">
                    {wa && <a className="btnlink" href={wa} target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a>}
                    {pendente && <Botao id={a.id} status="confirmado" rotulo="Confirmar" classe="mini" />}
                    {a.status === 'confirmado' && <Botao id={a.id} status="realizado" rotulo="Marcar realizada" classe="mini" />}
                  </div>
                  {falhou && a.entrega?.erro && (
                    <p className="erroenvio">{String(a.entrega.erro).slice(0, 110).replace(/[.\s]+$/, '')}. Use "Abrir no WhatsApp".</p>
                  )}
                  <details className="mais">
                    <summary>Mais ações</summary>
                    <div className="menu">
                      {pendente && (
                        <form action={lembreteAgora} className="inline">
                          <input type="hidden" name="id" value={a.id} />
                          <SubmitButton className="sec mini" aguarde="Enviando…">Enviar lembrete agora</SubmitButton>
                        </form>
                      )}
                      {a.status !== 'realizado' && <Botao id={a.id} status="realizado" rotulo="Realizada" />}
                      {a.status !== 'faltou' && <Botao id={a.id} status="faltou" rotulo="Faltou" confirmar="Registrar falta deste paciente?" />}
                      {a.status !== 'cancelado' && <Botao id={a.id} status="cancelado" rotulo="Cancelar sessão" classe="perigo mini" confirmar="Cancelar esta sessão?" />}
                      {a.status !== 'pendente' && <Botao id={a.id} status="pendente" rotulo="Reabrir (pendente)" />}
                    </div>
                  </details>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {!visiveis.length && (
        <div className="vazio">
          <b>{filtro === 'todas' ? 'Nada agendado a partir de hoje' : 'Nenhuma sessão neste filtro'}</b>
          {filtro === 'todas' ? 'Use "+ Novo agendamento" para marcar uma sessão.' : <Link href="/agenda">Ver todas</Link>}
        </div>
      )}
    </>
  )
}
