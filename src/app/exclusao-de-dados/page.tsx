import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Exclusão de dados · Gilma Chaves',
  robots: { index: true, follow: true },
}

// Página pública (sem login): instruções de exclusão de dados exigidas pela Meta para publicar o app.
export default function ExclusaoDeDados() {
  return (
    <main className="centro" style={{ alignItems: 'flex-start' }}>
      <div className="card" style={{ maxWidth: 760, lineHeight: 1.6 }}>
        <h1 style={{ fontSize: 22, marginBottom: 4 }}>Exclusão de dados</h1>
        <p style={{ color: 'var(--mut)', marginBottom: 16 }}>Atualizada em 30/12/2026</p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>Como pedir</h2>
        <p>
          Envie uma mensagem à profissional pelo WhatsApp <b>+55 77 99107-4051</b> pedindo a exclusão
          dos seus dados. Use o mesmo número de telefone cadastrado na agenda, para que possamos
          confirmar que o pedido é seu. Não é preciso informar o motivo.
        </p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>O que é excluído</h2>
        <ul>
          <li>Nome e telefone (WhatsApp) cadastrados.</li>
          <li>Registro de consentimento e histórico de agendamentos.</li>
          <li>Metadados das mensagens de WhatsApp (envio, entrega, leitura e respostas aos botões).</li>
        </ul>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>O que pode ser mantido</h2>
        <p>
          O prontuário psicológico deve ser guardado pelo prazo mínimo exigido pela regulamentação
          profissional (Conselho Federal de Psicologia). Nesse caso ele permanece criptografado, com
          acesso restrito à profissional, e é eliminado ao fim do prazo legal.
        </p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>Prazo</h2>
        <p>Respondemos ao pedido em até 15 dias, informando o que foi excluído e o que precisa ser mantido por obrigação legal.</p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>Parar de receber mensagens</h2>
        <p>
          Para deixar de receber lembretes sem excluir os dados, responda &quot;Cancelar&quot; ao pedido
          de confirmação ou avise a profissional.
        </p>

        <p style={{ marginTop: 20 }}>
          Veja também a <Link href="/privacidade">Política de Privacidade</Link>.
        </p>
      </div>
    </main>
  )
}
