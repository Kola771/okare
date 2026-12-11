import { Skeleton } from '@/components/ui/States';

/**
 * Chargement affiché tout de suite pendant qu'une page client (accueil, fiche, favoris, compte…) se calcule
 * côté serveur : au clic, l'écran réagit immédiatement au lieu de rester figé sur la page précédente.
 */
export default function Loading() {
  return (
    <div role="status" aria-label="Chargement" className="bg-motif flex min-h-dvh flex-col">
      <div className="hidden items-center gap-3.5 border-b border-trait bg-surface px-8 py-3 lg:flex">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-11 max-w-[520px] flex-1" />
        <Skeleton className="ml-auto h-11 w-11 rounded-full" />
      </div>
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3.5 px-5 py-6 lg:px-8">
        <Skeleton className="h-9 w-2/3 max-w-[360px]" />
        <Skeleton className="h-5 w-1/2 max-w-[280px]" />
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-40" />)}
        </div>
      </div>
    </div>
  );
}
