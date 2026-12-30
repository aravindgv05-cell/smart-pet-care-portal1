import type {
  AdminOverview,
  AuthSession,
  CareTask,
  HealthLog,
  Pet,
  PetAnalysis,
  PublicProfileDetail,
  PublicProfileSummary,
  UserProfile,
  UserRole,
} from '../types.ts';

// Session token is held strictly in JS memory (never written to localStorage/sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON error body
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' ? data.error : `Request failed (${res.status}).`;
    throw new Error(message);
  }

  return data as T;
}

export const api = {
  async register(name: string, email: string, password: string): Promise<AuthSession> {
    const session = await request<AuthSession>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setAuthToken(session.token);
    return session;
  },

  async login(email: string, password: string): Promise<AuthSession> {
    const session = await request<AuthSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(session.token);
    return session;
  },

  async logout(): Promise<void> {
    try {
      await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  async me(): Promise<UserProfile> {
    const data = await request<{ user: UserProfile }>('/api/auth/me');
    return data.user;
  },

  async updateMyProfile(payload: {
    name: string;
    bio: string;
    location: string;
    isPublic: boolean;
  }): Promise<UserProfile> {
    const data = await request<{ user: UserProfile }>('/api/profile/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return data.user;
  },

  async listProfiles(): Promise<PublicProfileSummary[]> {
    const data = await request<{ profiles: PublicProfileSummary[] }>('/api/profiles');
    return data.profiles;
  },

  async getProfile(id: string): Promise<PublicProfileDetail> {
    const data = await request<{ profile: PublicProfileDetail }>(
      `/api/profiles/${encodeURIComponent(id)}`
    );
    return data.profile;
  },

  async getAdminOverview(): Promise<AdminOverview> {
    return request<AdminOverview>('/api/admin/overview');
  },

  async updateUserRole(userId: string, role: UserRole): Promise<UserProfile> {
    const data = await request<{ user: UserProfile }>(
      `/api/admin/users/${encodeURIComponent(userId)}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }
    );
    return data.user;
  },

  async deleteUser(userId: string): Promise<void> {
    await request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  },

  async listPets(): Promise<Pet[]> {
    const data = await request<{ pets: Pet[] }>('/api/pets');
    return data.pets;
  },

  async createPet(payload: Omit<Pet, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'analysis'>): Promise<Pet> {
    const data = await request<{ pet: Pet }>('/api/pets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.pet;
  },

  async updatePet(
    id: string,
    payload: Partial<Omit<Pet, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'analysis'>>
  ): Promise<Pet> {
    const data = await request<{ pet: Pet }>(`/api/pets/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return data.pet;
  },

  async deletePet(id: string): Promise<void> {
    await request<{ ok: boolean }>(`/api/pets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async uploadPetPhoto(id: string, imageDataUrl: string): Promise<Pet> {
    const data = await request<{ pet: Pet }>(`/api/pets/${encodeURIComponent(id)}/photo`, {
      method: 'POST',
      body: JSON.stringify({ imageDataUrl }),
    });
    return data.pet;
  },

  async removePetPhoto(id: string): Promise<Pet> {
    const data = await request<{ pet: Pet }>(`/api/pets/${encodeURIComponent(id)}/photo`, {
      method: 'DELETE',
    });
    return data.pet;
  },

  async analyzePet(id: string): Promise<{ pet: Pet; analysis: PetAnalysis }> {
    return request<{ pet: Pet; analysis: PetAnalysis }>(
      `/api/pets/${encodeURIComponent(id)}/analyze`,
      { method: 'POST' }
    );
  },

  async listTasks(): Promise<CareTask[]> {
    const data = await request<{ tasks: CareTask[] }>('/api/tasks');
    return data.tasks;
  },

  async createTask(
    payload: Omit<CareTask, 'id' | 'userId' | 'completed' | 'completedAt' | 'createdAt'>
  ): Promise<CareTask> {
    const data = await request<{ task: CareTask }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.task;
  },

  async updateTask(
    id: string,
    payload: Partial<Pick<CareTask, 'title' | 'notes' | 'date' | 'time' | 'completed'>>
  ): Promise<CareTask> {
    const data = await request<{ task: CareTask }>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return data.task;
  },

  async deleteTask(id: string): Promise<void> {
    await request<{ ok: boolean }>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listLogs(): Promise<HealthLog[]> {
    const data = await request<{ logs: HealthLog[] }>('/api/logs');
    return data.logs;
  },

  async createLog(payload: Omit<HealthLog, 'id' | 'userId' | 'createdAt'>): Promise<HealthLog> {
    const data = await request<{ log: HealthLog }>('/api/logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.log;
  },

  async deleteLog(id: string): Promise<void> {
    await request<{ ok: boolean }>(`/api/logs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
