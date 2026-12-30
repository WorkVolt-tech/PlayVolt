// The few parts of the Workers runtime this server uses, typed by hand to avoid a dependency.
export interface Stub { fetch(r: Request | string, init?: RequestInit): Promise<Response> }
export interface Namespace { idFromName(n: string): unknown; get(id: unknown): Stub }
export interface Limiter { limit(o: { key: string }): Promise<{ success: boolean }> }
export interface Storage { get<T>(k: string): Promise<T | undefined>; put(k: string, v: unknown): Promise<void>; deleteAll(): Promise<void>; setAlarm(at: number): Promise<void>; deleteAlarm(): Promise<void> }
export interface State { storage: Storage; blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T> }
export interface Socket { accept(): void; send(s: string): void; close(c?: number, r?: string): void; addEventListener(t: string, f: (e: { data?: unknown }) => void): void }
export interface Env { ROOMS: Namespace; HEROES: Namespace; /** Comma-separated. One `*` stands for a single name, such as a branch preview. */ ALLOWED_ORIGINS?: string; /** Limits per address. Left out in local tests. */ NEW_ROOMS?: Limiter; JOINS?: Limiter; /** '1' answers questions about a room's load. Never set in production. */ STATS?: string; /** JSON that shortens the waiting times. Tests only. */ TIMES?: string }
export const stub = (n: Namespace, name: string) => n.get(n.idFromName(name));
