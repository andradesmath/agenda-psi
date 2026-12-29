import { exigirUsuario } from '@/lib/supabase-server'
import { SubmitButton } from '@/components/SubmitButton'
import { salvarConfig } from './actions'

export const dynamic = 'force-dynamic'

export default async function Config(props: { searchParams: Promise<{ erro?: string }> }) {
  const searchParams = await props.searchParams
  const { sb } = await exigirUsuario()
  const { data: cfg } = await sb.from('config').select('*').maybeSingle()

  return (
    <>
      <div className="pagehead"><h1>Configurações</h1></div>
      {searchParams.erro && <p className="erro" role="alert">{searchParams.erro}</p>}

      <h2>Sessão e lembretes</h2>
      <form action={salvarConfig} className="row card">
        <label>Duração (min) <input type="number" name="duracao_min" defaultValue={cfg?.duracao_min ?? 50} min={10} max={240} /></label>
        <label>2º lembrete (horas antes; 0 desliga) <input type="number" name="lembrete2_horas" defaultValue={cfg?.lembrete2_horas ?? 3} min={0} max={24} /></label>
        <label className="chk"><input type="checkbox" name="confirmar_ao_agendar" defaultChecked={cfg?.confirmar_ao_agendar ?? true} /> Pedir confirmação por WhatsApp ao agendar</label>
        <SubmitButton aguarde="Salvando…">Salvar</SubmitButton>
      </form>
      <p className="mut">Sequência para sessões sem resposta: pedido ao agendar, lembrete 24h antes e 2º lembrete. Quem já confirmou ou cancelou não recebe mais nada.</p>

    </>
  )
}
