import type { HolidayKind, PetSpecies } from '../types.ts';

export const LOGIN_HERO_IMAGE = '/src/assets/images/login_hero_pet_1798610673123.jpg';
export const EMPTY_PORTAL_IMAGE = '/src/assets/images/portal_empty_pet_1798610673000.jpg';

const SPECIES_IMAGES: Partial<Record<PetSpecies, string>> = {
  Dog: '/src/assets/images/species_dog_1798610672394.jpg',
  Cat: '/src/assets/images/species_cat_1798610675456.jpg',
  Rabbit: '/src/assets/images/species_small_pet_1798610674234.jpg',
  'Small Mammal': '/src/assets/images/species_small_pet_1798610674234.jpg',
};

export function getSpeciesImage(species: PetSpecies): string | null {
  return SPECIES_IMAGES[species] ?? null;
}

export function formatAge(birthDate: string): string {
  if (!birthDate) return 'Age unspecified';
  const born = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(born.getTime())) return 'Age unspecified';

  const now = new Date();
  let months =
    (now.getFullYear() - born.getFullYear()) * 12 + (now.getMonth() - born.getMonth());
  if (now.getDate() < born.getDate()) months -= 1;

  if (months < 0) return 'Upcoming arrival';
  if (months < 1) return 'Under 1 month';
  if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'}`;
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (remMonths === 0) return `${years} ${years === 1 ? 'yr' : 'yrs'}`;
  return `${years} yr ${remMonths} mo`;
}

export function formatReadableDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function holidayKindLabel(kind: HolidayKind): string {
  if (kind === 'public') return 'Public holiday';
  if (kind === 'pet') return 'Pet observance';
  return 'Seasonal safety';
}

export function holidayKindTextColor(kind: HolidayKind): string {
  if (kind === 'public') return 'text-slate-700 dark:text-slate-300';
  if (kind === 'pet') return 'text-sky-700 dark:text-sky-400';
  return 'text-amber-700 dark:text-amber-400';
}

export function formatRelativeDays(daysAway: number): string {
  if (daysAway === 0) return 'Today';
  if (daysAway === 1) return 'Tomorrow';
  if (daysAway < 0) return `${Math.abs(daysAway)}d ago`;
  return `In ${daysAway} days`;
}
