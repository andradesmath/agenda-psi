import { entrar } from './actions'
import { SubmitButton } from '@/components/SubmitButton'

export default async function Login(props: { searchParams: Promise<{ erro?: string }> }) {
  const searchParams = await props.searchParams
  return (
    <main className="centro">
      <div className="marca"><img src="/logo.png" alt="Gilma Chaves, Psicóloga" /></div>
      <div className="card">
        <h1 style={{ fontSize: 20, marginBottom: 12 }}>Entrar</h1>
        {searchParams.erro && <p className="erro" role="alert">{searchParams.erro}</p>}
        <form action={entrar} className="stack">
          <label>E-mail <input name="email" type="email" required autoComplete="username" autoFocus /></label>
          <label>Senha <input name="senha" type="password" required autoComplete="current-password" /></label>
          <SubmitButton aguarde="Entrando…">Entrar</SubmitButton>
        </form>
      </div>
    </main>
  )
}
