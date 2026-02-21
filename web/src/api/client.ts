import type { Chapter, Comic, Progress } from '../types'

const BASE = '/api'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.json()
}

async function post<T = void>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error ?? res.statusText)
  }
  const text = await res.text()
  return text ? JSON.parse(text) : undefined as T
}

export interface AppConfig {
  libraryPath: string
  port: string
  configured: boolean
}

export const api = {
  getComics: () => get<Comic[]>('/comics'),
  getComic: (id: string) => get<Comic>(`/comics/${encodeURIComponent(id)}`),
  getChapter: (comicId: string, idx: number) =>
    get<Chapter>(`/comics/${encodeURIComponent(comicId)}/chapters/${idx}`),

  coverUrl: (comicId: string) =>
    `${BASE}/comics/${encodeURIComponent(comicId)}/cover`,
  imageUrl: (comicId: string, chapterName: string, filename: string) =>
    `${BASE}/image?comic=${encodeURIComponent(comicId)}&chapter=${encodeURIComponent(chapterName)}&file=${encodeURIComponent(filename)}`,

  getProgress: (comicId: string) =>
    get<Progress>(`/progress/${encodeURIComponent(comicId)}`),
  saveProgress: (p: { comicId: string; chapterIdx: number; pageIdx: number }) =>
    post('/progress', p),

  getRecent: () => get<Progress[]>('/recent'),

  getFavorites: () => get<string[]>('/favorites'),
  addFavorite: (id: string) =>
    fetch(`${BASE}/favorites/${encodeURIComponent(id)}`, { method: 'PUT' }),
  removeFavorite: (id: string) =>
    fetch(`${BASE}/favorites/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  scan: () => post<{ count: number }>('/scan'),

  getConfig: () => get<AppConfig>('/config'),
  saveConfig: (libraryPath: string) =>
    post<{ count: number }>('/config', { libraryPath }),

  browse: (path = '') => get<BrowseResult>(`/browse?path=${encodeURIComponent(path)}`),

  getNetwork: () => get<NetworkInfo>('/network'),
}

export interface BrowseResult {
  path: string
  parent: string
  dirs: string[]
  drives?: string[] // Windows only, when path is empty
}

export interface NetworkInfo {
  port: string
  ips: string[]
  urls: string[]
}

