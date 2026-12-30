import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Política de Privacidade · Gilma Chaves',
  robots: { index: true, follow: true },
}

// Página pública (sem login): exigida pela Meta para publicar o app do WhatsApp.
export default function Privacidade() {
  return (
    <main className="centro" style={{ alignItems: 'flex-start' }}>
      <div className="card" style={{ maxWidth: 760, lineHeight: 1.6 }}>
        <h1 style={{ fontSize: 22, marginBottom: 4 }}>Política de Privacidade</h1>
        <p style={{ color: 'var(--mut)', marginBottom: 16 }}>Atualizada em 30/12/2026</p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>1. Quem somos</h2>
        <p>
          Gilma Chaves Tavares, psicóloga (CRP 03/13116), é a controladora dos dados tratados neste
          sistema de agenda e prontuário, nos termos da Lei Geral de Proteção de Dados (Lei 13.709/2018).
        </p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>2. Dados que tratamos</h2>
        <ul>
          <li>Identificação e contato do paciente: nome e número de telefone (WhatsApp).</li>
          <li>Dados do agendamento: data, hora e situação (pendente, confirmado, cancelado).</li>
          <li>Registro do consentimento do paciente.</li>
          <li>Registros clínicos (prontuário), armazenados criptografados e acessíveis só à profissional.</li>
          <li>Metadados das mensagens de WhatsApp: horário de envio, entrega, leitura e resposta aos botões.</li>
        </ul>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>3. Finalidades e base legal</h2>
        <ul>
          <li>Agendar atendimentos e enviar pedidos de confirmação e lembretes por WhatsApp: execução do contrato de prestação de serviços e consentimento.</li>
          <li>Manter o prontuário: obrigação legal e regulatória (normas do Conselho Federal de Psicologia) e tutela da saúde.</li>
        </ul>
        <p>Não usamos os dados para publicidade nem os vendemos.</p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>4. Mensagens por WhatsApp</h2>
        <p>
          As mensagens são enviadas pela WhatsApp Business Platform (Meta Platforms). Enviamos apenas
          confirmação e lembrete de consulta, com nome, data e horário. Nenhum conteúdo clínico é
          enviado por WhatsApp. Para deixar de receber, responda &quot;Cancelar&quot; ao pedido de
          confirmação ou avise a profissional.
        </p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>5. Compartilhamento</h2>
        <p>
          Os dados ficam em provedores de infraestrutura que atuam como operadores: Supabase
          (banco de dados), Vercel (hospedagem) e Meta (entrega de mensagens). Não há outro
          compartilhamento, salvo por obrigação legal ou ordem judicial.
        </p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>6. Retenção</h2>
        <p>
          O prontuário é guardado pelo prazo mínimo exigido pela regulamentação profissional. Os
          demais dados são mantidos enquanto durar o acompanhamento e eliminados depois, quando a
          lei permitir.
        </p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>7. Seus direitos</h2>
        <p>
          Você pode pedir confirmação do tratamento, acesso, correção, anonimização ou eliminação de
          dados (quando cabível), portabilidade e informação sobre compartilhamento, além de revogar
          o consentimento. Pedidos de exclusão de dados: veja a página <Link href="/exclusao-de-dados">Exclusão de dados</Link> ou use o contato abaixo; respondemos em prazo
          razoável, ressalvadas as obrigações legais de guarda do prontuário.
        </p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>8. Segurança</h2>
        <p>
          Acesso restrito por login, comunicação criptografada (HTTPS), controle de acesso no banco
          de dados e criptografia do conteúdo do prontuário. Nenhum sistema é totalmente imune a
          incidentes; em caso de incidente relevante, comunicaremos os afetados e a ANPD conforme a lei.
        </p>

        <h2 style={{ fontSize: 16, marginTop: 16 }}>9. Contato</h2>
        <p>
          Gilma Chaves Tavares, Psicóloga (CRP 03/13116). WhatsApp: +55 77 99107-4051.
        </p>
      </div>
    </main>
  )
}
