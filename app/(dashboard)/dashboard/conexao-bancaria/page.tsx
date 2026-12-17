import { redirect } from 'next/navigation'

/** Rota antiga: o aviso de Open Finance e os bancos planejados ficam em Importar extrato. */
export default function ConexaoBancariaRedirectPage() {
  redirect('/dashboard/importar#open-finance')
}
