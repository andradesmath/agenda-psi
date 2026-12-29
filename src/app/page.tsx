import { redirect } from 'next/navigation'

export default function Home() {
  redirect('/agenda') // o middleware manda para /login se não houver sessão
}
