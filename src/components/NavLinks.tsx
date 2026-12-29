'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ITENS = [
  { href: '/agenda', rotulo: 'Agenda' },
  { href: '/pacientes', rotulo: 'Pacientes' },
  { href: '/config', rotulo: 'Configurações' },
]

// Marca a página atual (aria-current) para orientação visual e de leitores de tela.
export function NavLinks() {
  const path = usePathname()
  return (
    <>
      {ITENS.map((i) => {
        const ativo = path === i.href || path.startsWith(i.href + '/')
        return <Link key={i.href} href={i.href} aria-current={ativo ? 'page' : undefined}>{i.rotulo}</Link>
      })}
    </>
  )
}
