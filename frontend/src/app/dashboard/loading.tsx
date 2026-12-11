import { Skeleton } from '@/components/ui/States';

/**
 * Chargement d'une page de cet espace : affiché tout de suite dans la coquille (menu, en-tête) déjà en place,
 * pendant que la page se calcule côté serveur.
 */
export default function Loading() {
  return (
    <div role="status" aria-label="Chargement" className="flex flex-col gap-4">
      <Skeleton className="h-8 w-64 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
