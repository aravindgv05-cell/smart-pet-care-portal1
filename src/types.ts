export type PetSpecies =
  | 'Dog'
  | 'Cat'
  | 'Rabbit'
  | 'Bird'
  | 'Small Mammal'
  | 'Reptile'
  | 'Fish';

export type ActivityLevel = 'Low' | 'Moderate' | 'High' | 'Very High';

export type LivingEnvironment = 'Indoor' | 'Outdoor' | 'Indoor & Outdoor';

export type CareCategory =
  | 'Feeding'
  | 'Hydration'
  | 'Exercise'
  | 'Grooming'
  | 'Health & Vet'
  | 'Medication'
  | 'Enrichment'
  | 'Safety';

export type UserRole = 'admin' | 'user';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  bio: string;
  location: string;
  isPublic: boolean;
  createdAt: string;
}

export interface PublicPetCard {
  id: string;
  name: string;
  species: PetSpecies;
  breed: string;
  birthDate: string;
  weight: number;
  weightUnit: 'kg' | 'lb';
  activityLevel: ActivityLevel;
  environment: LivingEnvironment;
  photoUrl?: string;
}

export interface PublicProfileSummary {
  id: string;
  name: string;
  role: UserRole;
  bio: string;
  location: string;
  isPublic: boolean;
  createdAt: string;
  petCount: number;
  petsPreview: Array<{
    id: string;
    name: string;
    species: PetSpecies;
    photoUrl?: string;
  }>;
}

export interface PublicProfileDetail {
  id: string;
  name: string;
  role: UserRole;
  bio: string;
  location: string;
  isPublic: boolean;
  createdAt: string;
  pets: PublicPetCard[];
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  location: string;
  isPublic: boolean;
  petCount: number;
  taskCount: number;
  logCount: number;
  createdAt: string;
}

export interface AdminOverview {
  stats: {
    totalUsers: number;
    totalAdmins: number;
    totalPets: number;
    totalTasks: number;
    totalLogs: number;
  };
  users: AdminUserRow[];
}

export interface SuggestedTask {
  title: string;
  category: CareCategory;
  frequency: 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly' | 'Once';
  notes: string;
  recommendedTime: string;
}

export interface PetAnalysis {
  generatedAt: string;
  lifeStage: string;
  overallSummary: string;
  nutrition: {
    dailyCaloriesEstimate: string;
    hydrationTarget: string;
    feedingSchedule: string;
    keyGuidelines: string[];
    foodsToAvoid: string[];
  };
  exerciseAndEnrichment: {
    dailyActivityTarget: string;
    recommendedActivities: string[];
    mentalStimulation: string[];
  };
  preventiveHealth: {
    vetCheckupCadence: string;
    coreVaccinesOrScreenings: string[];
    parasitePrevention: string;
    warningSignsToWatch: string[];
  };
  groomingAndHygiene: {
    brushingAndCoat: string;
    bathingCadence: string;
    nailsAndDental: string;
    habitatOrLitter: string;
  };
  environmentAndComfort: {
    idealSetup: string;
    temperatureGuidance: string;
    sleepAndRest: string;
  };
  holidaySafety: {
    summary: string;
    seasonalAlerts: string[];
  };
  suggestedTasks: SuggestedTask[];
  disclaimer: string;
}

export interface Pet {
  id: string;
  userId: string;
  name: string;
  species: PetSpecies;
  breed: string;
  birthDate: string; // YYYY-MM-DD or ''
  weight: number;
  weightUnit: 'kg' | 'lb';
  sex: 'Female' | 'Male' | 'Unknown';
  neutered: boolean;
  activityLevel: ActivityLevel;
  environment: LivingEnvironment;
  dietPreference: string;
  allergiesAndConditions: string;
  vetClinic: string;
  microchipId: string;
  photoUrl?: string;
  createdAt: string;
  updatedAt: string;
  analysis?: PetAnalysis;
}

export interface CareTask {
  id: string;
  userId: string;
  petId: string;
  title: string;
  category: CareCategory;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM or ''
  frequency: 'Once' | 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly';
  notes: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface HealthLog {
  id: string;
  userId: string;
  petId: string;
  date: string; // YYYY-MM-DD
  type: 'Weight' | 'Vet Visit' | 'Vaccine' | 'Symptom' | 'Medication' | 'Grooming' | 'Note';
  title: string;
  value?: string;
  notes: string;
  createdAt: string;
}

export type HolidayKind = 'public' | 'pet' | 'safety';

export interface Holiday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  kind: HolidayKind;
  region: string;
  petSafetyTip: string;
}

export interface AuthSession {
  token: string;
  user: UserProfile;
}
