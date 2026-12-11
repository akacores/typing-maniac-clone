import { identifyUser, trackAuthSignIn, trackAuthSignOut } from './AnalyticsService';
import { addBreadcrumb, captureException, clearUser, setUser } from './ObservabilityService';

const PLAYER_ID_KEY = 'codemaniac_player_id';
const NICKNAME_KEY = 'codemaniac_nickname';
const NAME_RE = /^[\p{L}\p{N} _.-]{2,16}$/u;
const REQUEST_TIMEOUT_MS = 4000;

export interface GlobalLeaderboardEntry {
  id: string;
  user_id: string;
  username: string;
  score: number;
  level: number;
  avatar_url?: string;
  created_at: string;
}

export interface AuthUser {
  id: string;
  email?: string;
  name?: string;
  avatar?: string;
}

function newPlayerId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  const hex = () => Math.floor(Math.random() * 16).toString(16);
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) =>
    c === 'x' ? hex() : ((Math.random() * 4) | 8).toString(16)
  );
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`api/${path}`, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Identidad ligera: un id aleatorio guardado en el navegador y un apodo.
 * El ranking vive en el servidor propio (server/index.mjs, SQLite).
 * Si la API no responde, el juego usa el ranking local.
 */
class AuthServiceImpl {
  private online = false;
  private currentUser: AuthUser | null = null;

  isConfigured(): boolean {
    return this.online;
  }

  async initialize(): Promise<AuthUser | null> {
    try {
      await api<{ ok: boolean }>('health');
      this.online = true;
    } catch {
      this.online = false;
    }
    this.loadUser();
    return this.currentUser;
  }

  private loadUser() {
    const name = localStorage.getItem(NICKNAME_KEY);
    if (!this.online || !name || !NAME_RE.test(name)) {
      this.currentUser = null;
      return;
    }
    this.currentUser = { id: this.getPlayerId(), name };
    setUser(this.currentUser.id, name);
    identifyUser(this.currentUser.id, { name });
  }

  private getPlayerId(): string {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      id = newPlayerId();
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  }

  getUser(): AuthUser | null {
    return this.currentUser;
  }

  getSavedNickname(): string {
    return localStorage.getItem(NICKNAME_KEY) || '';
  }

  validateNickname(raw: string): { ok: boolean; name: string; error?: string } {
    const name = raw.trim().replace(/\s+/g, ' ');
    if (!NAME_RE.test(name)) {
      return { ok: false, name, error: 'Usa de 2 a 16 letras, números, espacios, _ . o -' };
    }
    return { ok: true, name };
  }

  setNickname(raw: string): { success: boolean; error?: string } {
    const check = this.validateNickname(raw);
    if (!check.ok) return { success: false, error: check.error };
    localStorage.setItem(NICKNAME_KEY, check.name);
    this.loadUser();
    addBreadcrumb('auth', 'Nickname set');
    trackAuthSignIn('guest');
    return { success: true };
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(NICKNAME_KEY);
    this.currentUser = null;
    clearUser();
    trackAuthSignOut();
  }

  async submitScore(score: number, level: number): Promise<{ rank: number; total: number } | null> {
    const user = this.currentUser;
    if (!this.online || !user) return null;

    try {
      return await api<{ rank: number; total: number }>('score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: user.id, name: user.name, score, level }),
      });
    } catch (err) {
      captureException(err as Error, { operation: 'submitScore', score, level });
      return null;
    }
  }

  async getLeaderboard(limit = 20): Promise<GlobalLeaderboardEntry[]> {
    if (!this.online) return [];
    try {
      return await api<GlobalLeaderboardEntry[]>(`leaderboard?limit=${limit}`);
    } catch (err) {
      captureException(err as Error, { operation: 'getLeaderboard' });
      return [];
    }
  }

  async getUserRank(): Promise<{ rank: number; score: number; level: number; total: number } | null> {
    const user = this.currentUser;
    if (!this.online || !user) return null;
    try {
      return await api<{ rank: number; score: number; level: number; total: number }>(
        `rank?player=${encodeURIComponent(user.id)}`
      );
    } catch {
      return null; // 404: aún no tiene puntuación
    }
  }
}

export const authService = new AuthServiceImpl();
