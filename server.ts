import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import type {
  ActivityLevel,
  CareCategory,
  CareTask,
  HealthLog,
  LivingEnvironment,
  Pet,
  PetAnalysis,
  PetSpecies,
  PublicPetCard,
  PublicProfileDetail,
  PublicProfileSummary,
  UserProfile,
  UserRole,
} from './src/types.ts';

interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

interface DataStore {
  users: Record<string, StoredUser>;
  pets: Record<string, Pet>;
  tasks: Record<string, CareTask>;
  logs: Record<string, HealthLog>;
}

interface AuthedRequest extends Request {
  userId?: string;
  token?: string;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral in-memory fallback avoids static hardcoded signing keys
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const revokedTokens = new Set<string>();

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'pawsight-store.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const PHOTO_FILENAME_REGEX = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;
const DATA_URL_IMAGE_REGEX = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_PHOTO_BYTES = 500 * 1024; // 500 KB max after compression

function detectImageExtension(buf: Buffer): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function savePetPhotoFromDataUrl(dataUrl: string): { photoUrl: string } | { error: string } {
  const match = DATA_URL_IMAGE_REGEX.exec(dataUrl);
  if (!match) {
    return { error: 'Please upload a valid JPG, PNG, or WebP image.' };
  }
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length === 0 || buf.length > MAX_PHOTO_BYTES) {
    return { error: 'Compressed image must be smaller than 500 KB.' };
  }
  const detected = detectImageExtension(buf);
  if (!detected) {
    return { error: 'Uploaded file does not appear to be a valid image.' };
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    return { error: 'Invalid upload destination.' };
  }
  fs.writeFileSync(targetPath, buf);
  return { photoUrl: `/api/pet-photos/${filename}` };
}

function removePetPhotoFile(photoUrl?: string): void {
  if (!photoUrl || !photoUrl.startsWith('/api/pet-photos/')) return;
  const filename = photoUrl.slice('/api/pet-photos/'.length);
  if (!PHOTO_FILENAME_REGEX.test(filename)) return;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) return;
  if (fs.existsSync(targetPath)) {
    try {
      fs.unlinkSync(targetPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

const ALLOWED_SPECIES: ReadonlyArray<PetSpecies> = [
  'Dog',
  'Cat',
  'Rabbit',
  'Bird',
  'Small Mammal',
  'Reptile',
  'Fish',
];
const ALLOWED_ACTIVITY: ReadonlyArray<ActivityLevel> = [
  'Low',
  'Moderate',
  'High',
  'Very High',
];
const ALLOWED_ENV: ReadonlyArray<LivingEnvironment> = [
  'Indoor',
  'Outdoor',
  'Indoor & Outdoor',
];
const ALLOWED_CATEGORIES: ReadonlyArray<CareCategory> = [
  'Feeding',
  'Hydration',
  'Exercise',
  'Grooming',
  'Health & Vet',
  'Medication',
  'Enrichment',
  'Safety',
];
const ALLOWED_FREQUENCIES = [
  'Once',
  'Daily',
  'Weekly',
  'Monthly',
  'Quarterly',
  'Yearly',
] as const;
const ALLOWED_LOG_TYPES = [
  'Weight',
  'Vet Visit',
  'Vaccine',
  'Symptom',
  'Medication',
  'Grooming',
  'Note',
] as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}$/;

function createEmptyStore(): DataStore {
  return {
    users: {},
    pets: {},
    tasks: {},
    logs: {},
  };
}

function loadStore(): DataStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const empty = createEmptyStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DataStore>;
    const rawUsers = parsed.users ?? {};
    const normalizedUsers: Record<string, StoredUser> = {};
    for (const [id, u] of Object.entries(rawUsers)) {
      normalizedUsers[id] = {
        ...u,
        role: u.role === 'admin' ? 'admin' : 'user',
        bio: typeof u.bio === 'string' ? u.bio : '',
        location: typeof u.location === 'string' ? u.location : '',
        isPublic: typeof u.isPublic === 'boolean' ? u.isPublic : true,
      };
    }
    return {
      users: normalizedUsers,
      pets: parsed.pets ?? {},
      tasks: parsed.tasks ?? {},
      logs: parsed.logs ?? {},
    };
  } catch {
    return createEmptyStore();
  }
}

let store: DataStore = loadStore();

function persistStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `pawsight-store.${crypto.randomUUID()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyPassword(password: string, saltHex: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPassword(password, saltHex), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + TOKEN_TTL_MS, jti: crypto.randomUUID() })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return store.users[parsed.uid] ? parsed.uid : null;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  req.userId = userId;
  req.token = token;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = req.userId ? store.users[req.userId] : undefined;
  if (!user || user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access is required.' });
    return;
  }
  next();
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function safeUser(u: StoredUser): UserProfile {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role === 'admin' ? 'admin' : 'user',
    bio: u.bio ?? '',
    location: u.location ?? '',
    isPublic: u.isPublic !== false,
    createdAt: u.createdAt,
  };
}

function toPublicPetCard(pet: Pet): PublicPetCard {
  return {
    id: pet.id,
    name: pet.name,
    species: pet.species,
    breed: pet.breed,
    birthDate: pet.birthDate,
    weight: pet.weight,
    weightUnit: pet.weightUnit,
    activityLevel: pet.activityLevel,
    environment: pet.environment,
    photoUrl: pet.photoUrl,
  };
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Baseline security headers (no X-Frame-Options so preview iframe works smoothly)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

// ---- Auth Routes ----
app.post('/api/auth/register', (req, res) => {
  const name = cleanString(req.body?.name, 80);
  const email = cleanString(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
    return;
  }
  if (!EMAIL_REGEX.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }

  const existing = Object.values(store.users).find((u) => u.email === email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }

  const id = crypto.randomUUID();
  const salt = crypto.randomBytes(16).toString('hex');
  const isFirstAccount = Object.keys(store.users).length === 0;
  const user: StoredUser = {
    id,
    name,
    email,
    role: isFirstAccount ? 'admin' : 'user',
    bio: '',
    location: '',
    isPublic: true,
    passwordSalt: salt,
    passwordHash: hashPassword(password, salt),
    createdAt: new Date().toISOString(),
  };

  store.users[id] = user;
  persistStore();

  const token = signToken(id);
  res.status(201).json({ token, user: safeUser(user) });
});

// ---- Community Profiles (All authenticated users can visit) ----
app.patch('/api/profile/me', requireAuth, (req: AuthedRequest, res) => {
  const user = store.users[req.userId!];
  const name = cleanString(req.body?.name ?? user.name, 80);
  const bio = cleanString(req.body?.bio ?? user.bio, 300);
  const location = cleanString(req.body?.location ?? user.location, 80);
  const isPublic =
    typeof req.body?.isPublic === 'boolean' ? req.body.isPublic : user.isPublic !== false;

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter a display name (at least 2 characters).' });
    return;
  }

  user.name = name;
  user.bio = bio;
  user.location = location;
  user.isPublic = isPublic;
  store.users[user.id] = user;
  persistStore();
  res.json({ user: safeUser(user) });
});

app.get('/api/profiles', requireAuth, (req: AuthedRequest, res) => {
  const requester = store.users[req.userId!];
  const allPets = Object.values(store.pets);

  const profiles: PublicProfileSummary[] = Object.values(store.users)
    .filter((u) => u.isPublic !== false || u.id === requester.id || requester.role === 'admin')
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      return a.createdAt.localeCompare(b.createdAt);
    })
    .map((u) => {
      const userPets = allPets.filter((p) => p.userId === u.id);
      return {
        id: u.id,
        name: u.name,
        role: u.role === 'admin' ? 'admin' : 'user',
        bio: u.bio ?? '',
        location: u.location ?? '',
        isPublic: u.isPublic !== false,
        createdAt: u.createdAt,
        petCount: userPets.length,
        petsPreview: userPets.slice(0, 4).map((p) => ({
          id: p.id,
          name: p.name,
          species: p.species,
          photoUrl: p.photoUrl,
        })),
      };
    });

  res.json({ profiles });
});

app.get('/api/profiles/:id', requireAuth, (req: AuthedRequest, res) => {
  const requester = store.users[req.userId!];
  const target = store.users[req.params.id];
  if (!target) {
    res.status(404).json({ error: 'Member profile not found.' });
    return;
  }
  if (
    target.isPublic === false &&
    target.id !== requester.id &&
    requester.role !== 'admin'
  ) {
    res.status(403).json({ error: 'This member profile is set to private.' });
    return;
  }

  const pets = Object.values(store.pets)
    .filter((p) => p.userId === target.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(toPublicPetCard);

  const profile: PublicProfileDetail = {
    id: target.id,
    name: target.name,
    role: target.role === 'admin' ? 'admin' : 'user',
    bio: target.bio ?? '',
    location: target.location ?? '',
    isPublic: target.isPublic !== false,
    createdAt: target.createdAt,
    pets,
  };

  res.json({ profile });
});

// ---- Admin Routes (strictly role === 'admin') ----
app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
  const usersList = Object.values(store.users);
  const petsList = Object.values(store.pets);
  const tasksList = Object.values(store.tasks);
  const logsList = Object.values(store.logs);

  const rows = usersList
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      return a.createdAt.localeCompare(b.createdAt);
    })
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role === 'admin' ? 'admin' : 'user',
      location: u.location ?? '',
      isPublic: u.isPublic !== false,
      petCount: petsList.filter((p) => p.userId === u.id).length,
      taskCount: tasksList.filter((t) => t.userId === u.id).length,
      logCount: logsList.filter((l) => l.userId === u.id).length,
      createdAt: u.createdAt,
    }));

  res.json({
    stats: {
      totalUsers: usersList.length,
      totalAdmins: usersList.filter((u) => u.role === 'admin').length,
      totalPets: petsList.length,
      totalTasks: tasksList.length,
      totalLogs: logsList.length,
    },
    users: rows,
  });
});

app.patch('/api/admin/users/:id/role', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const target = store.users[req.params.id];
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const role: UserRole | null =
    req.body?.role === 'admin' || req.body?.role === 'user' ? req.body.role : null;
  if (!role) {
    res.status(400).json({ error: 'Role must be admin or user.' });
    return;
  }
  if (target.role === 'admin' && role === 'user') {
    const adminCount = Object.values(store.users).filter((u) => u.role === 'admin').length;
    if (adminCount <= 1) {
      res.status(400).json({ error: 'At least one admin account must remain active.' });
      return;
    }
  }
  target.role = role;
  store.users[target.id] = target;
  persistStore();
  res.json({ user: safeUser(target) });
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const target = store.users[req.params.id];
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.id === req.userId) {
    res.status(400).json({ error: 'You cannot delete your own active admin account.' });
    return;
  }
  if (target.role === 'admin') {
    const adminCount = Object.values(store.users).filter((u) => u.role === 'admin').length;
    if (adminCount <= 1) {
      res.status(400).json({ error: 'Cannot delete the last remaining admin account.' });
      return;
    }
  }

  // Delete target user's pets and photo files
  for (const [pid, pet] of Object.entries(store.pets)) {
    if (pet.userId === target.id) {
      removePetPhotoFile(pet.photoUrl);
      delete store.pets[pid];
    }
  }
  for (const [tid, task] of Object.entries(store.tasks)) {
    if (task.userId === target.id) {
      delete store.tasks[tid];
    }
  }
  for (const [lid, log] of Object.entries(store.logs)) {
    if (log.userId === target.id) {
      delete store.logs[lid];
    }
  }
  delete store.users[target.id];
  persistStore();
  res.json({ ok: true });
});

app.post('/api/auth/login', (req, res) => {
  const email = cleanString(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!EMAIL_REGEX.test(email) || !password) {
    res.status(400).json({ error: 'Please enter your email and password.' });
    return;
  }

  const user = Object.values(store.users).find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signToken(user.id);
  res.json({ token, user: safeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = store.users[req.userId!];
  res.json({ user: safeUser(user) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.token) {
    revokedTokens.add(req.token);
  }
  res.json({ ok: true });
});

// ---- Pet Routes ----
app.get('/api/pets', requireAuth, (req: AuthedRequest, res) => {
  const pets = Object.values(store.pets)
    .filter((p) => p.userId === req.userId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  res.json({ pets });
});

app.post('/api/pets', requireAuth, (req: AuthedRequest, res) => {
  const name = cleanString(req.body?.name, 60);
  const species = cleanString(req.body?.species, 30) as PetSpecies;
  const breed = cleanString(req.body?.breed, 80);
  const birthDate = cleanString(req.body?.birthDate, 10);
  const weightRaw = Number(req.body?.weight);
  const weightUnit = req.body?.weightUnit === 'lb' ? 'lb' : 'kg';
  const sex =
    req.body?.sex === 'Female' || req.body?.sex === 'Male' ? req.body.sex : 'Unknown';
  const neutered = Boolean(req.body?.neutered);
  const activityLevel = ALLOWED_ACTIVITY.includes(req.body?.activityLevel)
    ? (req.body.activityLevel as ActivityLevel)
    : 'Moderate';
  const environment = ALLOWED_ENV.includes(req.body?.environment)
    ? (req.body.environment as LivingEnvironment)
    : 'Indoor';
  const dietPreference = cleanString(req.body?.dietPreference, 200);
  const allergiesAndConditions = cleanString(req.body?.allergiesAndConditions, 400);
  const vetClinic = cleanString(req.body?.vetClinic, 120);
  const microchipId = cleanString(req.body?.microchipId, 60);

  if (!name) {
    res.status(400).json({ error: 'Pet name is required.' });
    return;
  }
  if (!ALLOWED_SPECIES.includes(species)) {
    res.status(400).json({ error: 'Please select a valid species.' });
    return;
  }
  if (birthDate && !DATE_REGEX.test(birthDate)) {
    res.status(400).json({ error: 'Birth date must use YYYY-MM-DD format.' });
    return;
  }
  if (!Number.isFinite(weightRaw) || weightRaw <= 0 || weightRaw > 500) {
    res.status(400).json({ error: 'Please enter a valid positive weight.' });
    return;
  }

  const now = new Date().toISOString();
  const pet: Pet = {
    id: crypto.randomUUID(),
    userId: req.userId!,
    name,
    species,
    breed: breed || 'Mixed / Unspecified',
    birthDate,
    weight: Math.round(weightRaw * 10) / 10,
    weightUnit,
    sex,
    neutered,
    activityLevel,
    environment,
    dietPreference,
    allergiesAndConditions,
    vetClinic,
    microchipId,
    createdAt: now,
    updatedAt: now,
  };

  store.pets[pet.id] = pet;
  persistStore();
  res.status(201).json({ pet });
});

app.put('/api/pets/:id', requireAuth, (req: AuthedRequest, res) => {
  const existing = store.pets[req.params.id];
  if (!existing || existing.userId !== req.userId) {
    res.status(404).json({ error: 'Pet not found.' });
    return;
  }

  const name = cleanString(req.body?.name ?? existing.name, 60);
  const species = (cleanString(req.body?.species ?? existing.species, 30) ||
    existing.species) as PetSpecies;
  const breed = cleanString(req.body?.breed ?? existing.breed, 80);
  const birthDate = cleanString(req.body?.birthDate ?? existing.birthDate, 10);
  const weightRaw = req.body?.weight !== undefined ? Number(req.body.weight) : existing.weight;
  const weightUnit =
    req.body?.weightUnit === 'lb' || req.body?.weightUnit === 'kg'
      ? req.body.weightUnit
      : existing.weightUnit;
  const sex =
    req.body?.sex === 'Female' || req.body?.sex === 'Male' || req.body?.sex === 'Unknown'
      ? req.body.sex
      : existing.sex;
  const neutered =
    typeof req.body?.neutered === 'boolean' ? req.body.neutered : existing.neutered;
  const activityLevel = ALLOWED_ACTIVITY.includes(req.body?.activityLevel)
    ? (req.body.activityLevel as ActivityLevel)
    : existing.activityLevel;
  const environment = ALLOWED_ENV.includes(req.body?.environment)
    ? (req.body.environment as LivingEnvironment)
    : existing.environment;

  if (!name || !ALLOWED_SPECIES.includes(species) || !Number.isFinite(weightRaw) || weightRaw <= 0 || weightRaw > 500) {
    res.status(400).json({ error: 'Please provide valid pet details.' });
    return;
  }
  if (birthDate && !DATE_REGEX.test(birthDate)) {
    res.status(400).json({ error: 'Birth date must use YYYY-MM-DD format.' });
    return;
  }

  const updated: Pet = {
    ...existing,
    name,
    species,
    breed: breed || 'Mixed / Unspecified',
    birthDate,
    weight: Math.round(weightRaw * 10) / 10,
    weightUnit,
    sex,
    neutered,
    activityLevel,
    environment,
    dietPreference: cleanString(req.body?.dietPreference ?? existing.dietPreference, 200),
    allergiesAndConditions: cleanString(
      req.body?.allergiesAndConditions ?? existing.allergiesAndConditions,
      400
    ),
    vetClinic: cleanString(req.body?.vetClinic ?? existing.vetClinic, 120),
    microchipId: cleanString(req.body?.microchipId ?? existing.microchipId, 60),
    updatedAt: new Date().toISOString(),
  };

  store.pets[updated.id] = updated;
  persistStore();
  res.json({ pet: updated });
});

app.delete('/api/pets/:id', requireAuth, (req: AuthedRequest, res) => {
  const existing = store.pets[req.params.id];
  if (!existing || existing.userId !== req.userId) {
    res.status(404).json({ error: 'Pet not found.' });
    return;
  }
  delete store.pets[existing.id];
  removePetPhotoFile(existing.photoUrl);
  // Clean up related tasks and logs
  for (const [tid, task] of Object.entries(store.tasks)) {
    if (task.petId === existing.id && task.userId === req.userId) {
      delete store.tasks[tid];
    }
  }
  for (const [lid, log] of Object.entries(store.logs)) {
    if (log.petId === existing.id && log.userId === req.userId) {
      delete store.logs[lid];
    }
  }
  persistStore();
  res.json({ ok: true });
});

// ---- Pet Photo Routes ----
app.get('/api/pet-photos/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!PHOTO_FILENAME_REGEX.test(filename)) {
    res.status(404).end();
    return;
  }
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
    res.status(404).end();
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const contentType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(targetPath);
});

app.post('/api/pets/:id/photo', requireAuth, (req: AuthedRequest, res) => {
  const pet = store.pets[req.params.id];
  if (!pet || pet.userId !== req.userId) {
    res.status(404).json({ error: 'Pet not found.' });
    return;
  }
  const imageDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
  const saved = savePetPhotoFromDataUrl(imageDataUrl);
  if ('error' in saved) {
    res.status(400).json({ error: saved.error });
    return;
  }
  removePetPhotoFile(pet.photoUrl);
  pet.photoUrl = saved.photoUrl;
  pet.updatedAt = new Date().toISOString();
  store.pets[pet.id] = pet;
  persistStore();
  res.json({ pet });
});

app.delete('/api/pets/:id/photo', requireAuth, (req: AuthedRequest, res) => {
  const pet = store.pets[req.params.id];
  if (!pet || pet.userId !== req.userId) {
    res.status(404).json({ error: 'Pet not found.' });
    return;
  }
  removePetPhotoFile(pet.photoUrl);
  delete pet.photoUrl;
  pet.updatedAt = new Date().toISOString();
  store.pets[pet.id] = pet;
  persistStore();
  res.json({ pet });
});

// ---- AI Pet Needs Analysis (Gemini Interactions API) ----
app.post('/api/pets/:id/analyze', requireAuth, async (req: AuthedRequest, res) => {
  const pet = store.pets[req.params.id];
  if (!pet || pet.userId !== req.userId) {
    res.status(404).json({ error: 'Pet not found.' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'AI analysis is unavailable because the GEMINI_API_KEY secret is not configured in Settings > Secrets.',
    });
    return;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const ageContext = pet.birthDate
    ? `Date of birth: ${pet.birthDate} (today is ${todayStr})`
    : 'Date of birth: unknown (infer adult care baseline and note uncertainty)';

  const prompt = `Analyze all comprehensive care needs for this pet and return strictly structured JSON.

Pet Profile:
- Name: ${pet.name}
- Species: ${pet.species}
- Breed: ${pet.breed}
- ${ageContext}
- Weight: ${pet.weight} ${pet.weightUnit}
- Sex: ${pet.sex} (${pet.neutered ? 'Spayed/Neutered' : 'Intact'})
- Activity Level: ${pet.activityLevel}
- Living Environment: ${pet.environment}
- Current Diet Preference: ${pet.dietPreference || 'Not specified'}
- Allergies / Medical Conditions / Notes: ${pet.allergiesAndConditions || 'None reported'}

Current Date: ${todayStr}

Provide practical, evidence-based, species-accurate guidance tailored specifically to this pet's life stage, breed, weight, activity, living environment, and any reported conditions. Include upcoming holiday and seasonal safety advice relevant from ${todayStr} onward, plus 6 actionable suggested care tasks that the owner can add directly to their pet care calendar.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are a veterinary care planner providing clear, practical, compassionate, species-specific wellness guidance. Always be concise, factual, and tailored to the exact pet profile. Never diagnose medical conditions; include a brief veterinary disclaimer.',
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            lifeStage: { type: 'string' },
            overallSummary: { type: 'string' },
            nutrition: {
              type: 'object',
              properties: {
                dailyCaloriesEstimate: { type: 'string' },
                hydrationTarget: { type: 'string' },
                feedingSchedule: { type: 'string' },
                keyGuidelines: { type: 'array', items: { type: 'string' } },
                foodsToAvoid: { type: 'array', items: { type: 'string' } },
              },
              required: [
                'dailyCaloriesEstimate',
                'hydrationTarget',
                'feedingSchedule',
                'keyGuidelines',
                'foodsToAvoid',
              ],
            },
            exerciseAndEnrichment: {
              type: 'object',
              properties: {
                dailyActivityTarget: { type: 'string' },
                recommendedActivities: { type: 'array', items: { type: 'string' } },
                mentalStimulation: { type: 'array', items: { type: 'string' } },
              },
              required: ['dailyActivityTarget', 'recommendedActivities', 'mentalStimulation'],
            },
            preventiveHealth: {
              type: 'object',
              properties: {
                vetCheckupCadence: { type: 'string' },
                coreVaccinesOrScreenings: { type: 'array', items: { type: 'string' } },
                parasitePrevention: { type: 'string' },
                warningSignsToWatch: { type: 'array', items: { type: 'string' } },
              },
              required: [
                'vetCheckupCadence',
                'coreVaccinesOrScreenings',
                'parasitePrevention',
                'warningSignsToWatch',
              ],
            },
            groomingAndHygiene: {
              type: 'object',
              properties: {
                brushingAndCoat: { type: 'string' },
                bathingCadence: { type: 'string' },
                nailsAndDental: { type: 'string' },
                habitatOrLitter: { type: 'string' },
              },
              required: ['brushingAndCoat', 'bathingCadence', 'nailsAndDental', 'habitatOrLitter'],
            },
            environmentAndComfort: {
              type: 'object',
              properties: {
                idealSetup: { type: 'string' },
                temperatureGuidance: { type: 'string' },
                sleepAndRest: { type: 'string' },
              },
              required: ['idealSetup', 'temperatureGuidance', 'sleepAndRest'],
            },
            holidaySafety: {
              type: 'object',
              properties: {
                summary: { type: 'string' },
                seasonalAlerts: { type: 'array', items: { type: 'string' } },
              },
              required: ['summary', 'seasonalAlerts'],
            },
            suggestedTasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  category: {
                    type: 'string',
                    enum: [
                      'Feeding',
                      'Hydration',
                      'Exercise',
                      'Grooming',
                      'Health & Vet',
                      'Medication',
                      'Enrichment',
                      'Safety',
                    ],
                  },
                  frequency: {
                    type: 'string',
                    enum: ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Once'],
                  },
                  notes: { type: 'string' },
                  recommendedTime: { type: 'string' },
                },
                required: ['title', 'category', 'frequency', 'notes', 'recommendedTime'],
              },
            },
            disclaimer: { type: 'string' },
          },
          required: [
            'lifeStage',
            'overallSummary',
            'nutrition',
            'exerciseAndEnrichment',
            'preventiveHealth',
            'groomingAndHygiene',
            'environmentAndComfort',
            'holidaySafety',
            'suggestedTasks',
            'disclaimer',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'The analysis returned an empty response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(rawText) as Omit<PetAnalysis, 'generatedAt'>;
    const analysis: PetAnalysis = {
      ...parsed,
      generatedAt: new Date().toISOString(),
    };

    pet.analysis = analysis;
    pet.updatedAt = new Date().toISOString();
    store.pets[pet.id] = pet;
    persistStore();

    res.json({ pet, analysis });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to complete pet needs analysis.';
    res.status(502).json({
      error: `Pet needs analysis failed: ${message}`,
    });
  }
});

// ---- Care Task Routes ----
app.get('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
  const tasks = Object.values(store.tasks)
    .filter((t) => t.userId === req.userId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  res.json({ tasks });
});

app.post('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
  const petId = cleanString(req.body?.petId, 80);
  const pet = store.pets[petId];
  if (!pet || pet.userId !== req.userId) {
    res.status(400).json({ error: 'Please select a valid pet.' });
    return;
  }

  const title = cleanString(req.body?.title, 120);
  const category = ALLOWED_CATEGORIES.includes(req.body?.category)
    ? (req.body.category as CareCategory)
    : 'Health & Vet';
  const date = cleanString(req.body?.date, 10);
  const time = cleanString(req.body?.time, 5);
  const frequency = ALLOWED_FREQUENCIES.includes(req.body?.frequency)
    ? req.body.frequency
    : 'Once';
  const notes = cleanString(req.body?.notes, 500);

  if (!title) {
    res.status(400).json({ error: 'Task title is required.' });
    return;
  }
  if (!DATE_REGEX.test(date)) {
    res.status(400).json({ error: 'Please provide a valid date.' });
    return;
  }
  if (time && !TIME_REGEX.test(time)) {
    res.status(400).json({ error: 'Time must use HH:MM format.' });
    return;
  }

  const task: CareTask = {
    id: crypto.randomUUID(),
    userId: req.userId!,
    petId,
    title,
    category,
    date,
    time,
    frequency,
    notes,
    completed: false,
    createdAt: new Date().toISOString(),
  };

  store.tasks[task.id] = task;
  persistStore();
  res.status(201).json({ task });
});

app.patch('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
  const existing = store.tasks[req.params.id];
  if (!existing || existing.userId !== req.userId) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  const completed =
    typeof req.body?.completed === 'boolean' ? req.body.completed : existing.completed;
  const date =
    typeof req.body?.date === 'string' && DATE_REGEX.test(req.body.date)
      ? req.body.date
      : existing.date;
  const time =
    typeof req.body?.time === 'string' && (!req.body.time || TIME_REGEX.test(req.body.time))
      ? req.body.time
      : existing.time;
  const title =
    typeof req.body?.title === 'string' ? cleanString(req.body.title, 120) || existing.title : existing.title;
  const notes =
    typeof req.body?.notes === 'string' ? cleanString(req.body.notes, 500) : existing.notes;

  const updated: CareTask = {
    ...existing,
    title,
    notes,
    date,
    time,
    completed,
    completedAt: completed ? existing.completedAt ?? new Date().toISOString() : undefined,
  };

  store.tasks[updated.id] = updated;
  persistStore();
  res.json({ task: updated });
});

app.delete('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
  const existing = store.tasks[req.params.id];
  if (!existing || existing.userId !== req.userId) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  delete store.tasks[existing.id];
  persistStore();
  res.json({ ok: true });
});

// ---- Health Log Routes ----
app.get('/api/logs', requireAuth, (req: AuthedRequest, res) => {
  const logs = Object.values(store.logs)
    .filter((l) => l.userId === req.userId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  res.json({ logs });
});

app.post('/api/logs', requireAuth, (req: AuthedRequest, res) => {
  const petId = cleanString(req.body?.petId, 80);
  const pet = store.pets[petId];
  if (!pet || pet.userId !== req.userId) {
    res.status(400).json({ error: 'Please select a valid pet.' });
    return;
  }

  const date = cleanString(req.body?.date, 10);
  const type = ALLOWED_LOG_TYPES.includes(req.body?.type) ? req.body.type : 'Note';
  const title = cleanString(req.body?.title, 120);
  const value = cleanString(req.body?.value, 60);
  const notes = cleanString(req.body?.notes, 600);

  if (!DATE_REGEX.test(date) || !title) {
    res.status(400).json({ error: 'Date and title are required.' });
    return;
  }

  const log: HealthLog = {
    id: crypto.randomUUID(),
    userId: req.userId!,
    petId,
    date,
    type,
    title,
    value: value || undefined,
    notes,
    createdAt: new Date().toISOString(),
  };

  store.logs[log.id] = log;
  persistStore();
  res.status(201).json({ log });
});

app.delete('/api/logs/:id', requireAuth, (req: AuthedRequest, res) => {
  const existing = store.logs[req.params.id];
  if (!existing || existing.userId !== req.userId) {
    res.status(404).json({ error: 'Log entry not found.' });
    return;
  }
  delete store.logs[existing.id];
  persistStore();
  res.json({ ok: true });
});

// Handle malformed JSON payloads cleanly
app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
  if ('status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }
  next(err);
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Pet Care server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
