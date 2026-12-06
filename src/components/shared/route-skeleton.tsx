export function RouteSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Cargando contenido">
      <div className="h-8 w-52 animate-pulse rounded bg-muted" />
      <div className="h-28 animate-pulse rounded-lg bg-muted" />
      <div className="h-48 animate-pulse rounded-lg bg-muted" />
    </div>
  )
}
