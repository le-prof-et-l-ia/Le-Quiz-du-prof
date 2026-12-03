import { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';

interface AppHeaderProps {
  onAccueil?: () => void;
  actions?: ReactNode;
}

export default function AppHeader({ onAccueil, actions }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-cream/95 backdrop-blur-sm text-ink">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <button
          type="button"
          onClick={onAccueil}
          className="flex items-center gap-3 text-left transition-opacity hover:opacity-85 cursor-pointer"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-deep text-cream shadow-sm">
            <Sparkles className="h-5 w-5 text-accent" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-serif text-lg font-bold tracking-tight text-ink">Le Quiz du prof</span>
            <span className="hidden text-[11px] uppercase tracking-[0.12em] text-muted sm:block">
              Outil pour la classe — Le Prof et l’IA
            </span>
          </span>
        </button>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
    </header>
  );
}
