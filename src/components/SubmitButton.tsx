'use client'
import { useFormStatus } from 'react-dom'

// Botão de envio: desabilita durante a requisição (evita duplo clique, que reenviaria WhatsApp)
// e, se `confirmar` for dado, pede confirmação antes de enviar.
export function SubmitButton({
  children, aguarde = 'Aguarde…', className, confirmar,
}: { children: React.ReactNode; aguarde?: string; className?: string; confirmar?: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      aria-busy={pending}
      onClick={(e) => { if (confirmar && !window.confirm(confirmar)) e.preventDefault() }}
    >
      {pending ? aguarde : children}
    </button>
  )
}
