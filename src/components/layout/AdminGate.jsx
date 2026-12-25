import { Lock } from 'lucide-react'
import { EmptyState } from '../ui/EmptyState'
import { ADMIN, useIsAdmin } from '../../lib/identity'

/** Só o administrador vê o conteúdo (as Ferramentas). */
export function AdminGate({ children }) {
  const isAdmin = useIsAdmin()
  if (isAdmin) return children
  return <EmptyState icon={Lock} title="Sem acesso" description={`As Ferramentas são só para o ${ADMIN}.`} />
}
