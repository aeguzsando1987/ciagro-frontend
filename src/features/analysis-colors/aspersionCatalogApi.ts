import { useQuery } from '@tanstack/react-query'
import { doRefresh } from '@/lib/api/client'
import { tokens } from '@/lib/auth/tokens'

export type TechnicalRevision = {
  id: string
  revision: number
  valid_from: string
  valid_until: string | null
  change_reason: string
  [key: string]: unknown
}

export type CatalogAsset = {
  id: string
  tenant: string
  code: string
  name: string
  manufacturer: string
  model_name: string
  serial_number: string
  notes: string
  is_active: boolean
  technical_status: 'registrado' | 'incompleto'
  missing_technical_fields: string[]
  latest_revision?: TechnicalRevision | null
  sprayer_type?: string
  variant?: string
  [key: string]: unknown
}

export type EquipmentCombination = {
  id: string
  tractor: string
  tractor_name: string
  sprayer: string
  sprayer_name: string
  is_active: boolean
  notes: string
  latest_revision: {
    revision: number
    valid_from: string
    compatibility_status: 'compatible' | 'incompatible' | 'unverified'
    compatibility_findings: string[]
  } | null
}

const apiBase = import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')

function detailMessage(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined
  const value = body as Record<string, unknown>
  const detail = value.detail ?? value.non_field_errors
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map(String).join(' ')
  for (const [key, item] of Object.entries(value)) {
    if (Array.isArray(item)) return `${key}: ${item.map(String).join(' ')}`
    if (typeof item === 'string') return `${key}: ${item}`
  }
  return undefined
}

export async function aspersionRequest<T>(
  tenantId: string,
  path: string,
  method: 'GET' | 'POST' | 'PATCH' = 'GET',
  body?: unknown,
): Promise<T> {
  const url = `${apiBase}/aspersion-assets/${path.replace(/^\//, '')}${path.includes('?') ? '&' : '?'}tenant=${encodeURIComponent(tenantId)}`
  const perform = (token: string | null) => fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  let response: Response
  try {
    response = await perform(tokens.getAccess())
    if (response.status === 401 && tokens.getRefresh()) response = await perform(await doRefresh())
  } catch (error) {
    throw new Error(`No hay conexión con el catálogo de aspersión. ${error instanceof Error ? error.message : ''}`)
  }
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(detailMessage(payload) ?? `La API respondió HTTP ${response.status}.`)
  }
  return payload as T
}

export async function listCatalog<T>(tenantId: string, resource: string): Promise<T[]> {
  const rows: T[] = []
  let page = 1
  while (true) {
    const result = await aspersionRequest<T[] | { results?: T[]; next?: string | null }>(tenantId, `${resource}/?page=${page}`)
    if (Array.isArray(result)) return result
    rows.push(...(result.results ?? []))
    if (!result.next) return rows
    page += 1
  }
}

export function useAspersionCatalog(tenantId: string) {
  const enabled = !!tenantId
  const tractors = useQuery({ queryKey: ['aspersion-assets', tenantId, 'tractors'], queryFn: () => listCatalog<CatalogAsset>(tenantId, 'tractors'), enabled, retry: false })
  const sprayers = useQuery({ queryKey: ['aspersion-assets', tenantId, 'sprayers'], queryFn: () => listCatalog<CatalogAsset>(tenantId, 'sprayers'), enabled, retry: false })
  const pumps = useQuery({ queryKey: ['aspersion-assets', tenantId, 'pumps'], queryFn: () => listCatalog<CatalogAsset>(tenantId, 'pumps'), enabled, retry: false })
  const nozzles = useQuery({ queryKey: ['aspersion-assets', tenantId, 'nozzles'], queryFn: () => listCatalog<CatalogAsset>(tenantId, 'nozzles'), enabled, retry: false })
  const combinations = useQuery({ queryKey: ['aspersion-assets', tenantId, 'combinations'], queryFn: () => listCatalog<EquipmentCombination>(tenantId, 'combinations'), enabled, retry: false })
  return { tractors, sprayers, pumps, nozzles, combinations }
}
