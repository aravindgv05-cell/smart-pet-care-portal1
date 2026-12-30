import { useEffect, useState } from 'react';
import { Bird, Cat, Dog, Fish, PawPrint, Rabbit, Turtle } from 'lucide-react';
import type { PetSpecies } from '../types.ts';
import { getSpeciesImage } from '../lib/petHelpers.ts';

interface PetAvatarProps {
  species: PetSpecies;
  name: string;
  photoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 w-9 rounded-lg',
  md: 'h-12 w-12 rounded-xl',
  lg: 'h-20 w-20 rounded-2xl',
};

const ICON_SIZES: Record<'sm' | 'md' | 'lg', number> = {
  sm: 18,
  md: 22,
  lg: 32,
};

function renderFallbackIcon(species: PetSpecies, iconSize: number) {
  switch (species) {
    case 'Dog':
      return <Dog size={iconSize} strokeWidth={1.6} />;
    case 'Cat':
      return <Cat size={iconSize} strokeWidth={1.6} />;
    case 'Rabbit':
    case 'Small Mammal':
      return <Rabbit size={iconSize} strokeWidth={1.6} />;
    case 'Bird':
      return <Bird size={iconSize} strokeWidth={1.6} />;
    case 'Fish':
      return <Fish size={iconSize} strokeWidth={1.6} />;
    case 'Reptile':
      return <Turtle size={iconSize} strokeWidth={1.6} />;
    default:
      return <PawPrint size={iconSize} strokeWidth={1.6} />;
  }
}

export function PetAvatar({
  species,
  name,
  photoUrl,
  size = 'md',
  className = '',
}: PetAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl, species]);

  const src = photoUrl || getSpeciesImage(species);

  if (src && !imgFailed) {
    return (
      <div
        className={`shrink-0 overflow-hidden bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 ${SIZE_CLASSES[size]} ${className}`}
      >
        <img
          src={src}
          alt={`${name} (${species})`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`${name} (${species})`}
      className={`shrink-0 flex items-center justify-center bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/70 ${SIZE_CLASSES[size]} ${className}`}
    >
      {renderFallbackIcon(species, ICON_SIZES[size])}
    </div>
  );
}
