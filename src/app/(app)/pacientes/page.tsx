import Link from 'next/link'
import { exigirUsuario } from '@/lib/supabase-server'
import { fmtTelefone } from '@/lib/format'
import { SubmitButton } from '@/components/SubmitButton'
import { criarPaciente } from './actions'

export const dynamic = 'force-dynamic'

export default async function Pacientes(props: { searchParams: Promise<{ erro?: string; q?: string }> }) {
  const searchParams = await props.searchParams
  const { sb } = await exigirUsuario()
  const { data } = await sb.from('paciente').select('id, nome, telefone, consentimento_whatsapp, ativo').order('nome')

  // Busca simples por nome ou telefone (a lista é pequena; filtra em memória, sem montar SQL com texto livre).
  const q = (searchParams.q ?? '').trim().toLowerCase()
  const dig = q.replace(/\D/g, '')
  const lista = (data ?? []).filter((p: any) =>
    !q || p.nome.toLowerCase().includes(q) || (dig.length >= 3 && String(p.telefone).replace(/\D/g, '').includes(dig)))

  return (
    <>
      <div className="pagehead">
        <h1>Pacientes</h1>
        <p className="mut">{data?.length ?? 0} cadastrados</p>
      </div>
      {searchParams.erro && <p className="erro" role="alert">{searchParams.erro}</p>}

      <details className="novo" open={!data?.length || undefined}>
        <summary>+ Novo paciente</summary>
        <form action={criarPaciente} className="row card">
          <label>Nome <input name="nome" required autoComplete="off" /></label>
          <label>Telefone (com DDD) <input name="telefone" required type="tel" inputMode="tel" placeholder="(75) 99999-8888" /></label>
          <label>E-mail <input name="email" type="email" /></label>
          <label className="chk"><input type="checkbox" name="consentimento" /> Autorizou lembretes por WhatsApp</label>
          <SubmitButton aguarde="Salvando…">Cadastrar</SubmitButton>
        </form>
      </details>

      <form method="get" className="busca" role="search">
        <input type="search" name="q" defaultValue={searchParams.q ?? ''} placeholder="Buscar por nome ou telefone" aria-label="Buscar paciente" />
        <button className="sec">Buscar</button>
      </form>

      <ul className="lista">
        {lista.map((p: any) => (
          <li key={p.id}>
            <Link href={`/pacientes/${p.id}`} className="paciente">
              <span className="nome">{p.nome}</span>
              <span className="mut">{fmtTelefone(p.telefone)}</span>
              {p.consentimento_whatsapp
                ? <span className="tag wa-ok">WhatsApp autorizado</span>
                : <span className="tag">sem WhatsApp</span>}
            </Link>
          </li>
        ))}
      </ul>
      {!lista.length && (
        <div className="vazio">
          <b>{q ? 'Nenhum paciente encontrado' : 'Nenhum paciente ainda'}</b>
          {q ? <Link href="/pacientes">Limpar busca</Link> : 'Use "+ Novo paciente" para começar.'}
        </div>
      )}
    </>
  )
}
