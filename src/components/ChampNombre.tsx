import { useEffect, useRef, useState } from 'react';

interface ChampNombreProps {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number | 'any';
  entier?: boolean;
  className?: string;
  title?: string;
  'aria-label'?: string;
}

/**
 * Champ numérique tolérant les saisies intermédiaires (champ vide, valeur en cours de frappe
 * temporairement hors bornes) et n'appliquant le bornage qu'à la validation (perte de focus ou Entrée).
 */
export default function ChampNombre({
  id,
  value,
  onChange,
  min,
  max,
  step,
  entier = true,
  className = '',
  title,
  'aria-label': ariaLabel,
}: ChampNombreProps) {
  const [texte, setTexte] = useState(() => String(value));
  const lastCommittedRef = useRef(value);

  useEffect(() => {
    if (value !== lastCommittedRef.current) {
      lastCommittedRef.current = value;
      setTexte(String(value));
    }
  }, [value]);

  const modeEntierPositif = entier && min !== undefined && min >= 0;

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.validity?.badInput) return;
    const brut = e.target.value;
    setTexte(brut);

    const normalise = brut.trim().replace(',', '.');
    if (normalise === '' || normalise === '-' || normalise.endsWith('.')) return;

    const n = Number(normalise);
    if (!Number.isFinite(n)) return;
    if (entier && !Number.isInteger(n)) return;
    if ((min !== undefined && n < min) || (max !== undefined && n > max)) return;

    lastCommittedRef.current = n;
    onChange(n);
  }

  function validerSaisie() {
    const normalise = texte.trim().replace(',', '.');
    const brutNum = Number(normalise);
    if (normalise === '' || !Number.isFinite(brutNum)) {
      setTexte(String(value));
      return;
    }

    let n = entier ? Math.round(brutNum) : brutNum;
    if (min !== undefined) n = Math.max(min, n);
    if (max !== undefined) n = Math.min(max, n);

    lastCommittedRef.current = n;
    setTexte(String(n));
    if (n !== value) {
      onChange(n);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      validerSaisie();
      return;
    }
    if (e.key === 'Escape') {
      setTexte(String(value));
      e.currentTarget.blur();
      return;
    }
    if (modeEntierPositif && ['e', 'E', '+', '-', '.', ','].includes(e.key)) {
      e.preventDefault();
    }
  }

  const normalise = texte.trim().replace(',', '.');
  const estIntermediaire = normalise === '' || normalise === '-' || normalise.endsWith('.');
  const nCourant = estIntermediaire ? NaN : Number(normalise);
  const horsBornes =
    !estIntermediaire &&
    (!Number.isFinite(nCourant) ||
      (min !== undefined && nCourant < min) ||
      (max !== undefined && nCourant > max));

  const classeBordure = horsBornes
    ? 'border-amber-500 ring-1 ring-amber-500/40'
    : 'border-line';

  return (
    <input
      id={id}
      type={modeEntierPositif ? 'number' : 'text'}
      inputMode={modeEntierPositif ? 'numeric' : 'decimal'}
      min={modeEntierPositif ? min : undefined}
      max={modeEntierPositif ? max : undefined}
      step={modeEntierPositif ? (step ?? 1) : undefined}
      value={texte}
      onChange={handleChange}
      onBlur={validerSaisie}
      onKeyDown={handleKeyDown}
      title={title}
      aria-label={ariaLabel}
      className={`${className} ${classeBordure}`.trim()}
    />
  );
}
