import type { Holiday } from '../types.ts';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
}

export function getTodayIso(): string {
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Returns YYYY-MM-DD for the nth occurrence (1-based) of weekday (0=Sun..6=Sat) in monthIndex (0..11).
 */
function nthWeekday(year: number, monthIndex: number, weekday: number, nth: number): string {
  const first = new Date(year, monthIndex, 1);
  const diff = (weekday - first.getDay() + 7) % 7;
  const day = 1 + diff + (nth - 1) * 7;
  return formatIsoDate(year, monthIndex, day);
}

/**
 * Returns YYYY-MM-DD for the last occurrence of weekday (0=Sun..6=Sat) in monthIndex (0..11).
 */
function lastWeekday(year: number, monthIndex: number, weekday: number): string {
  const last = new Date(year, monthIndex + 1, 0);
  const diff = (last.getDay() - weekday + 7) % 7;
  const day = last.getDate() - diff;
  return formatIsoDate(year, monthIndex, day);
}

/**
 * Anonymous Gregorian algorithm for Easter Sunday.
 */
function getEasterDate(year: number): { monthIndex: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { monthIndex: month - 1, day };
}

function addDaysIso(year: number, monthIndex: number, day: number, offsetDays: number): string {
  const d = new Date(year, monthIndex, day + offsetDays);
  return formatIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Computes public holidays, international pet awareness days, and seasonal safety alerts
 * accurately for any given calendar year.
 */
export function getHolidaysForYear(year: number): Holiday[] {
  const easter = getEasterDate(year);
  const thanksgiving = nthWeekday(year, 10, 4, 4); // 4th Thursday in November
  const [, tMonth, tDay] = thanksgiving.split('-').map(Number);

  const list: Holiday[] = [
    // January
    {
      id: `nyd-${year}`,
      date: formatIsoDate(year, 0, 1),
      name: "New Year's Day",
      kind: 'public',
      region: 'International',
      petSafetyTip:
        'Check collars and microchip details after midnight fireworks, and keep leftover party foods and alcohol out of reach.',
    },
    {
      id: `dress-pet-${year}`,
      date: formatIsoDate(year, 0, 14),
      name: 'Dress Up Your Pet Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Only use comfortable, breathable garments without small buttons or loose cords, and remove immediately if your pet seems stressed.',
    },
    {
      id: `mlk-${year}`,
      date: nthWeekday(year, 0, 1, 3),
      name: 'Martin Luther King Jr. Day',
      kind: 'public',
      region: 'US Federal',
      petSafetyTip:
        'A calm long weekend is a great time to refresh your pet emergency contact card and inspect winter paw gear.',
    },

    // February
    {
      id: `valentine-${year}`,
      date: formatIsoDate(year, 1, 14),
      name: "Valentine's Day",
      kind: 'safety',
      region: 'International',
      petSafetyTip:
        'Keep chocolate, xylitol candies, ribbons, and lilies away from pets — lilies are severely toxic to cats even in small amounts.',
    },
    {
      id: `presidents-${year}`,
      date: nthWeekday(year, 1, 1, 3),
      name: "Presidents' Day",
      kind: 'public',
      region: 'US Federal',
      petSafetyTip:
        'Verify local veterinary clinic holiday hours before the long weekend if medications need refills.',
    },
    {
      id: `love-pet-${year}`,
      date: formatIsoDate(year, 1, 20),
      name: 'Love Your Pet Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Schedule dedicated enrichment play and run a quick wellness check on teeth, ears, nails, and coat condition.',
    },

    // March
    {
      id: `puppy-day-${year}`,
      date: formatIsoDate(year, 2, 23),
      name: 'International Puppy Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Review vaccination boosters and positive-reinforcement socialization goals for young dogs and new rescues.',
    },
    {
      id: `good-friday-${year}`,
      date: addDaysIso(year, easter.monthIndex, easter.day, -2),
      name: 'Good Friday',
      kind: 'public',
      region: 'International',
      petSafetyTip:
        'Prepare quiet resting spaces before weekend family visits and remind guests not to share table scraps.',
    },
    {
      id: `easter-${year}`,
      date: formatIsoDate(year, easter.monthIndex, easter.day),
      name: 'Easter Sunday',
      kind: 'safety',
      region: 'International',
      petSafetyTip:
        'Keep plastic grass, foil wrappers, chocolate eggs, grapes, and Easter lilies completely secured away from curious noses.',
    },

    // April
    {
      id: `pet-day-${year}`,
      date: formatIsoDate(year, 3, 11),
      name: 'National Pet Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Audit your pet’s diet, update current weight logs, and check flea, tick, and heartworm prevention dates.',
    },
    {
      id: `earth-day-${year}`,
      date: formatIsoDate(year, 3, 22),
      name: 'Earth Day',
      kind: 'safety',
      region: 'Global',
      petSafetyTip:
        'Watch out for lawn fertilizers, slug bait, and cocoa mulch when spending more spring time outdoors.',
    },
    {
      id: `world-vet-${year}`,
      date: lastWeekday(year, 3, 6),
      name: 'World Veterinary Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Ideal reminder to book annual wellness exams, dental assessments, and senior blood panels.',
    },

    // May
    {
      id: `mothers-day-${year}`,
      date: nthWeekday(year, 4, 0, 2),
      name: "Mother's Day",
      kind: 'safety',
      region: 'International',
      petSafetyTip:
        'Inspect floral bouquets before placing them indoors — remove lilies, tulips, and daffodils from cat- and dog-accessible tables.',
    },
    {
      id: `memorial-day-${year}`,
      date: lastWeekday(year, 4, 1),
      name: 'Memorial Day',
      kind: 'public',
      region: 'US Federal',
      petSafetyTip:
        'Temperatures climb quickly: provide constant shade, fresh cool water, and never leave pets in parked vehicles.',
    },

    // June
    {
      id: `hug-cat-${year}`,
      date: formatIsoDate(year, 5, 4),
      name: 'Hug Your Cat Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Let cats approach on their terms and refresh hydration fountains as early summer warmth sets in.',
    },
    {
      id: `juneteenth-${year}`,
      date: formatIsoDate(year, 5, 19),
      name: 'Juneteenth',
      kind: 'public',
      region: 'US Federal',
      petSafetyTip:
        'Test pavement temperature with the back of your hand for 7 seconds before midday walks.',
    },
    {
      id: `fathers-day-${year}`,
      date: nthWeekday(year, 5, 0, 3),
      name: "Father's Day",
      kind: 'safety',
      region: 'International',
      petSafetyTip:
        'Keep barbecue skewers, cooked bones, corn cobs, onions, and hot grill grease out of pet reach.',
    },

    // July
    {
      id: `canada-day-${year}`,
      date: formatIsoDate(year, 6, 1),
      name: 'Canada Day',
      kind: 'public',
      region: 'Canada',
      petSafetyTip:
        'If evening fireworks are planned, exercise pets early and settle them inside with white noise and closed curtains.',
    },
    {
      id: `july-4-${year}`,
      date: formatIsoDate(year, 6, 4),
      name: 'Independence Day',
      kind: 'public',
      region: 'US Federal',
      petSafetyTip:
        'High-risk firework night: keep pets indoors, verify ID tags and microchip registration, and avoid outdoor crowds.',
    },

    // August
    {
      id: `intl-cat-day-${year}`,
      date: formatIsoDate(year, 7, 8),
      name: 'International Cat Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Refresh scratching posts, rotate interactive toys, and confirm indoor window screens are secure.',
    },
    {
      id: `intl-dog-day-${year}`,
      date: formatIsoDate(year, 7, 26),
      name: 'International Dog Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Replace worn collars or leashes and schedule walks during cooler dawn and dusk hours.',
    },

    // September
    {
      id: `labor-day-${year}`,
      date: nthWeekday(year, 8, 1, 1),
      name: 'Labor Day',
      kind: 'public',
      region: 'US & Canada',
      petSafetyTip:
        'Secure water bowls and shaded zones during late-summer gatherings and check paws for burrs or ticks afterward.',
    },
    {
      id: `pet-memorial-${year}`,
      date: nthWeekday(year, 8, 0, 2),
      name: 'National Pet Memorial Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'A gentle day to reflect on beloved companions and keep care journals up to date.',
    },
    {
      id: `intl-rabbit-day-${year}`,
      date: nthWeekday(year, 8, 6, 4),
      name: 'International Rabbit Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Check hay freshness, nail lengths, and draft-free enclosure temperatures for rabbits and small mammals.',
    },

    // October
    {
      id: `world-animal-${year}`,
      date: formatIsoDate(year, 9, 4),
      name: 'World Animal Day',
      kind: 'pet',
      region: 'Global',
      petSafetyTip:
        'Review species-specific enrichment needs and verify seasonal vaccination schedules ahead of winter.',
    },
    {
      id: `columbus-indigenous-${year}`,
      date: nthWeekday(year, 9, 1, 2),
      name: 'Indigenous Peoples’ Day',
      kind: 'public',
      region: 'US Federal',
      petSafetyTip:
        'Autumn ticks remain active — perform full coat checks after woodland or park walks.',
    },
    {
      id: `halloween-${year}`,
      date: formatIsoDate(year, 9, 31),
      name: 'Halloween',
      kind: 'safety',
      region: 'International',
      petSafetyTip:
        'Keep pets safely inside a quiet room away from frequent doorbell rings, candy bowls, chocolate, xylitol, and candle flames.',
    },

    // November
    {
      id: `veterans-day-${year}`,
      date: formatIsoDate(year, 10, 11),
      name: 'Veterans Day',
      kind: 'public',
      region: 'US Federal',
      petSafetyTip:
        'Check antifreeze spills in driveways and garages as colder overnight temperatures arrive.',
    },
    {
      id: `thanksgiving-${year}`,
      date: thanksgiving,
      name: 'Thanksgiving Day',
      kind: 'public',
      region: 'US Federal',
      petSafetyTip:
        'Avoid turkey skin, cooked bones, stuffing, onions, garlic, raisins, and rich gravy; keep trash bins latched.',
    },
    {
      id: `black-friday-${year}`,
      date: addDaysIso(year, tMonth - 1, tDay, 1),
      name: 'Day After Thanksgiving',
      kind: 'safety',
      region: 'US',
      petSafetyTip:
        'Keep pets hydrated and stick to normal feeding times if hosting overnight holiday guests.',
    },

    // December
    {
      id: `winter-solstice-${year}`,
      date: formatIsoDate(year, 11, 21),
      name: 'Winter Solstice',
      kind: 'safety',
      region: 'Northern Hemisphere',
      petSafetyTip:
        'Short daylight hours: use reflective collars/harnesses for evening walks and wipe road salt off paws afterward.',
    },
    {
      id: `christmas-eve-${year}`,
      date: formatIsoDate(year, 11, 24),
      name: 'Christmas Eve',
      kind: 'safety',
      region: 'International',
      petSafetyTip:
        'Block access to tree water, tinsel, glass ornaments, and electrical cords before wrapping gifts.',
    },
    {
      id: `christmas-${year}`,
      date: formatIsoDate(year, 11, 25),
      name: 'Christmas Day',
      kind: 'public',
      region: 'International',
      petSafetyTip:
        'Keep chocolate, mince pies, grapes, macadamia nuts, ribbons, and small toy pieces safely off the floor.',
    },
    {
      id: `boxing-day-${year}`,
      date: formatIsoDate(year, 11, 26),
      name: 'Boxing Day',
      kind: 'public',
      region: 'UK / Canada / AU',
      petSafetyTip:
        'Take a quiet decompression walk and monitor pets for any stomach upset after festive gatherings.',
    },
    {
      id: `nye-${year}`,
      date: formatIsoDate(year, 11, 31),
      name: "New Year's Eve",
      kind: 'safety',
      region: 'International',
      petSafetyTip:
        'Major firework alert: double-check microchip info, keep pets indoors after dusk, draw blinds, and play calming background audio.',
    },
  ];

  return list.sort((a, b) => a.date.localeCompare(b.date));
}

export function getUpcomingHolidays(fromIso: string, count = 6): Array<Holiday & { daysAway: number }> {
  const [y] = fromIso.split('-').map(Number);
  const pool = [...getHolidaysForYear(y), ...getHolidaysForYear(y + 1)];
  const fromTime = new Date(`${fromIso}T00:00:00`).getTime();

  return pool
    .filter((h) => h.date >= fromIso)
    .slice(0, count)
    .map((h) => {
      const hTime = new Date(`${h.date}T00:00:00`).getTime();
      const daysAway = Math.round((hTime - fromTime) / (1000 * 60 * 60 * 24));
      return { ...h, daysAway };
    });
}
