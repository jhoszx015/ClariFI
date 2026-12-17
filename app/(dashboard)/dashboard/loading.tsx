import { Skeleton } from '@/components/ui/skeleton'

/** Aparece enquanto a próxima página do painel carrega, no lugar de ficar parado na anterior. */
export default function DashboardLoading() {
  return (
    <div className="space-y-6" role="status" aria-live="polite">
      <span className="sr-only">Carregando a página…</span>
      <div className="space-y-2.5">
        <Skeleton className="h-8 w-52 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="hidden h-28 rounded-xl lg:block" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  )
}
