import Link from 'next/link'
import { exigirUsuario } from '@/lib/supabase-server'
import { sair } from '../login/actions'
import { NavLinks } from '@/components/NavLinks'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await exigirUsuario() // defesa em profundidade: middleware + checagem no servidor
  return (
    <>
      <nav>
        <Link href="/agenda"><img src="/logo-marca.png" alt="Gilma Chaves, Psicóloga" /></Link>
        <NavLinks />
        <span className="sp" />
        <form action={sair}><button className="sec mini">Sair</button></form>
      </nav>
      <main>{children}</main>
    </>
  )
}
