import { notFound } from 'next/navigation'
import { exigirUsuario } from '@/lib/supabase-server'
import { decifrar } from '@/lib/evolucao-crypto'
import { fmtDataHora, fmtTelefone } from '@/lib/format'
import { SubmitButton } from '@/components/SubmitButton'
import { salvarEvolucao } from '../actions'

export const dynamic = 'force-dynamic'

export default async function Prontuario(props: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ erro?: string }>
}) {
  const [params, searchParams] = await Promise.all([props.params, props.searchParams])
  const { sb, user } = await exigirUsuario()
  const { data: pac } = await sb.from('paciente').select('*').eq('id', params.id).maybeSingle()
  if (!pac) notFound() // também cobre "id de outro dono": a RLS devolve vazio

  const [{ data: evos }, { data: ags }] = await Promise.all([
    sb.from('evolucao').select('id, created_at, agendamento_id, conteudo_cifrado')
      .eq('paciente_id', pac.id).order('created_at', { ascending: false }),
    sb.from('agendamento').select('id, inicio, status')
      .eq('paciente_id', pac.id).order('inicio', { ascending: false }).limit(20),
  ])

  // Trilha de auditoria: toda abertura de prontuário fica registrada.
  await sb.from('audit_log').insert({ owner: user.id, acao: 'ler', entidade: 'paciente', entidade_id: pac.id })

  const lista = (evos ?? []).map((e: any) => {
    let texto: string
    try { texto = decifrar(e.conteudo_cifrado) } catch { texto = '[falha ao decifrar: chave incorreta ou dado adulterado]' }
    return { ...e, texto }
  })

  return (
    <>
      <p className="mut"><a href="/pacientes">← Pacientes</a></p>
      <div className="pagehead">
        <h1>{pac.nome}</h1>
        {pac.consentimento_whatsapp ? <span className="tag wa-ok">WhatsApp autorizado</span> : <span className="tag">sem WhatsApp</span>}
      </div>
      <p className="mut">{fmtTelefone(pac.telefone)} · {pac.email ?? 'sem e-mail'}</p>
      {searchParams.erro && <p className="erro" role="alert">{searchParams.erro}</p>}

      <h2>Nova evolução</h2>
      <form action={salvarEvolucao} className="card">
        <input type="hidden" name="paciente_id" value={pac.id} />
        <div className="row">
          <label>Sessão (opcional)
            <select name="agendamento_id">
              <option value="">—</option>
              {(ags ?? []).map((a: any) => <option key={a.id} value={a.id}>{fmtDataHora(a.inicio)} ({a.status})</option>)}
            </select>
          </label>
        </div>
        <textarea name="conteudo" required placeholder="Registro da sessão…" />
        <p className="mut">Registro imutável: para corrigir, crie uma nova evolução (adendo).</p>
        <SubmitButton aguarde="Salvando…">Salvar evolução</SubmitButton>
      </form>

      <h2>Histórico</h2>
      {lista.map((e: any) => (
        <div className="card evo" key={e.id}>
          <div className="mut">{fmtDataHora(e.created_at)}</div>
          <div className="txt">{e.texto}</div>
        </div>
      ))}
      {!lista.length && <div className="vazio"><b>Sem evoluções</b>Os registros aparecem aqui, do mais recente ao mais antigo.</div>}
    </>
  )
}
