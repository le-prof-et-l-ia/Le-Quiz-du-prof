import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { HelpCircle, X } from 'lucide-react';

interface BulleAideProps {
  titre: string;
  labelBouton?: string;
  texteBouton?: string;
  align?: 'left' | 'right' | 'center';
  children: ReactNode;
}

export default function BulleAide({
  titre,
  labelBouton,
  texteBouton,
  align = 'left',
  children,
}: BulleAideProps) {
  const [epingle, setEpingle] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [alignEffectif, setAlignEffectif] = useState<'left' | 'right' | 'center'>(align);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const ouvert = epingle || survol;

  useLayoutEffect(() => {
    if (!ouvert || !rootRef.current) {
      setAlignEffectif(align);
      return;
    }
    const rect = rootRef.current.getBoundingClientRect();
    const largeurEstimee = 336;
    const vw = window.innerWidth;

    if (align === 'right' && rect.right - largeurEstimee < 0) {
      setAlignEffectif('left');
    } else if (align === 'left' && rect.left + largeurEstimee > vw) {
      setAlignEffectif('right');
    } else if (align === 'center') {
      const center = rect.left + rect.width / 2;
      if (center - largeurEstimee / 2 < 0) {
        setAlignEffectif('left');
      } else if (center + largeurEstimee / 2 > vw) {
        setAlignEffectif('right');
      } else {
        setAlignEffectif('center');
      }
    } else {
      setAlignEffectif(align);
    }
  }, [ouvert, align]);

  useEffect(() => {
    if (!epingle) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setEpingle(false);
        setSurvol(false);
      }
    }

    function onPointerDown(e: MouseEvent | TouchEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setEpingle(false);
      }
    }

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [epingle]);

  const alignClass =
    alignEffectif === 'right'
      ? 'right-0'
      : alignEffectif === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'left-0';

  return (
    <div
      ref={rootRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
    >
      <button
        type="button"
        aria-expanded={ouvert}
        aria-controls={panelId}
        aria-label={labelBouton || texteBouton || titre}
        onClick={() => setEpingle((v) => !v)}
        className={
          texteBouton
            ? `inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                ouvert
                  ? 'border-deep bg-mint/50 text-deep'
                  : 'border-line bg-white text-deep hover:border-deep hover:bg-mint/25'
              }`
            : `inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                ouvert
                  ? 'border-deep bg-mint/50 text-deep'
                  : 'border-line bg-white text-muted hover:border-deep hover:text-deep'
              }`
        }
      >
        <HelpCircle className="h-3.5 w-3.5 shrink-0" />
        {texteBouton && <span>{texteBouton}</span>}
      </button>

      {ouvert && (
        <div
          id={panelId}
          role="dialog"
          aria-label={titre}
          className={`absolute top-full mt-2 z-40 w-72 max-w-[calc(100vw-2rem)] sm:w-80 rounded-2xl border border-deep/20 bg-cream p-4 text-left text-xs leading-relaxed text-ink shadow-xl ${alignClass}`}
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <span className="font-bold text-deep">{titre}</span>
            {epingle && (
              <button
                type="button"
                aria-label="Fermer l’aide"
                onClick={() => {
                  setEpingle(false);
                  setSurvol(false);
                }}
                className="rounded-md p-0.5 text-muted hover:bg-paper hover:text-ink cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="space-y-2 text-muted">{children}</div>
        </div>
      )}
    </div>
  );
}
