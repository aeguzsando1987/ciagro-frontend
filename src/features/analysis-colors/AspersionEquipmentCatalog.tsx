import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuthStore } from '@/features/auth/useAuthStore'
import { aspersionRequest, type CatalogAsset, type EquipmentCombination, type TechnicalRevision, useAspersionCatalog } from './aspersionCatalogApi'

type AssetKind = 'tractors' | 'sprayers' | 'pumps' | 'nozzles'
type SectionDraft = { section_code: string; label: string; width_m: string; nozzle_revision: string; nozzle_count: string; spacing_mm: string }
type FormValues = Record<string, string>

const categories: Array<{ key: AssetKind | 'combinations'; label: string; singular: string; createTitle: string }> = [
  { key: 'tractors', label: 'Tractores', singular: 'tractor', createTitle: 'Nuevo tractor' },
  { key: 'sprayers', label: 'Aspersoras', singular: 'aspersora', createTitle: 'Nueva aspersora' },
  { key: 'pumps', label: 'Bombas', singular: 'bomba', createTitle: 'Nueva bomba' },
  { key: 'nozzles', label: 'Boquillas', singular: 'boquilla', createTitle: 'Nueva boquilla' },
  { key: 'combinations', label: 'Combinaciones', singular: 'combinación', createTitle: 'Nueva combinación' },
]

const identityFields = [
  { name: 'code', label: 'Código', required: true },
  { name: 'name', label: 'Nombre', required: true },
  { name: 'manufacturer', label: 'Fabricante' },
  { name: 'model_name', label: 'Modelo' },
  { name: 'serial_number', label: 'Número de serie' },
]

const technicalFields: Record<AssetKind, Array<{ name: string; label: string; unit?: string; type?: 'number' | 'text' }>> = {
  tractors: [
    { name: 'hitch_interface', label: 'Interfaz de enganche', type: 'text' },
    { name: 'lift_capacity_kg', label: 'Capacidad de levante', unit: 'kg', type: 'number' },
    { name: 'drawbar_vertical_capacity_kg', label: 'Capacidad vertical del enganche de tiro', unit: 'kg', type: 'number' },
    { name: 'pto_power_kw', label: 'Potencia de toma de fuerza', unit: 'kW', type: 'number' },
    { name: 'pto_speed_rpm', label: 'Velocidad de toma de fuerza', unit: 'rpm', type: 'number' },
    { name: 'hydraulic_flow_lpm', label: 'Caudal hidráulico disponible', unit: 'L/min', type: 'number' },
    { name: 'hydraulic_pressure_bar', label: 'Presión hidráulica disponible', unit: 'bar', type: 'number' },
  ],
  sprayers: [
    { name: 'mount_interface', label: 'Interfaz requerida', type: 'text' },
    { name: 'nominal_work_width_m', label: 'Ancho nominal de trabajo', unit: 'm', type: 'number' },
    { name: 'section_count', label: 'Número de secciones', type: 'number' },
    { name: 'transport_mass_kg', label: 'Masa de transporte', unit: 'kg', type: 'number' },
    { name: 'drawbar_vertical_load_kg', label: 'Carga vertical requerida en el enganche', unit: 'kg', type: 'number' },
    { name: 'pto_power_required_kw', label: 'Potencia de toma de fuerza requerida', unit: 'kW', type: 'number' },
    { name: 'pto_speed_required_rpm', label: 'Velocidad de toma de fuerza requerida', unit: 'rpm', type: 'number' },
    { name: 'hydraulic_flow_required_lpm', label: 'Caudal hidráulico requerido', unit: 'L/min', type: 'number' },
    { name: 'hydraulic_pressure_required_bar', label: 'Presión hidráulica requerida', unit: 'bar', type: 'number' },
  ],
  pumps: [
    { name: 'nominal_flow_lpm', label: 'Caudal nominal', unit: 'L/min', type: 'number' },
    { name: 'maximum_pressure_bar', label: 'Presión máxima', unit: 'bar', type: 'number' },
  ],
  nozzles: [
    { name: 'nominal_flow_lpm', label: 'Caudal nominal', unit: 'L/min', type: 'number' },
    { name: 'reference_pressure_bar', label: 'Presión de referencia', unit: 'bar', type: 'number' },
    { name: 'spray_angle_deg', label: 'Ángulo de aspersión', unit: 'grados', type: 'number' },
    { name: 'color', label: 'Color', type: 'text' },
    { name: 'droplet_class', label: 'Clase de gota', type: 'text' },
    { name: 'source', label: 'Referencia técnica / fabricante', type: 'text' },
  ],
}

const revisionLabels: Record<string, string> = {
  sprayer_type: 'Tipo de aspersora', hitch_interface: 'Interfaz de enganche', mount_interface: 'Interfaz requerida',
  lift_capacity_kg: 'Capacidad de levante (kg)', pto_power_kw: 'Potencia de TDF (kW)', pto_speed_rpm: 'Velocidad de TDF (rpm)',
  drawbar_vertical_capacity_kg: 'Capacidad vertical de tiro (kg)', drawbar_vertical_load_kg: 'Carga vertical requerida (kg)',
  hydraulic_flow_lpm: 'Caudal hidráulico disponible (L/min)', hydraulic_pressure_bar: 'Presión hidráulica disponible (bar)',
  nominal_flow_lpm: 'Caudal nominal (L/min)', maximum_pressure_bar: 'Presión máxima (bar)',
  reference_pressure_bar: 'Presión de referencia (bar)', spray_angle_deg: 'Ángulo de aspersión (grados)',
  color: 'Color', droplet_class: 'Clase de gota', source: 'Referencia técnica', pump_revision: 'Revisión de bomba',
  nominal_work_width_m: 'Ancho de trabajo (m)', section_count: 'Número de secciones', transport_mass_kg: 'Masa de transporte (kg)',
  requires_pto: 'Requiere toma de fuerza', pto_power_required_kw: 'Potencia TDF requerida (kW)', pto_speed_required_rpm: 'Velocidad TDF requerida (rpm)',
  requires_hydraulics: 'Requiere sistema hidráulico', hydraulic_flow_required_lpm: 'Caudal hidráulico requerido (L/min)',
  hydraulic_pressure_required_bar: 'Presión hidráulica requerida (bar)',
}

function localDate() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function statusLabel(status: 'compatible' | 'incompatible' | 'unverified') {
  if (status === 'compatible') return 'Compatible'
  if (status === 'incompatible') return 'Incompatible'
  return 'Pendiente de validar'
}

function assetTechnicalSummary(kind: AssetKind, asset: CatalogAsset): string[] {
  const revision = asset.latest_revision
  if (!revision) return []
  const fields: Record<AssetKind, Array<[string, string, string?]>> = {
    tractors: [
      ['hitch_interface', 'Enganche'], ['lift_capacity_kg', 'Levante', 'kg'],
      ['drawbar_vertical_capacity_kg', 'Tiro vertical', 'kg'],
      ['pto_power_kw', 'TDF', 'kW'], ['hydraulic_flow_lpm', 'Hidráulico', 'L/min'],
    ],
    sprayers: [
      ['sprayer_type', 'Tipo'], ['nominal_work_width_m', 'Ancho', 'm'],
      ['section_count', 'Secciones'], ['pump_revision', 'Bomba'], ['drawbar_vertical_load_kg', 'Carga tiro', 'kg'],
    ],
    pumps: [['nominal_flow_lpm', 'Caudal', 'L/min'], ['maximum_pressure_bar', 'Presión máxima', 'bar']],
    nozzles: [
      ['nominal_flow_lpm', 'Caudal', 'L/min'], ['reference_pressure_bar', 'Presión ref.', 'bar'],
      ['spray_angle_deg', 'Ángulo', '°'], ['droplet_class', 'Gota'],
    ],
  }
  const sprayerTypes: Record<string, string> = { mounted: 'Montada', trailed: 'Arrastrada', self_propelled: 'Autopropulsada', unknown: 'Por determinar' }
  return fields[kind].flatMap(([key, label, unit]) => {
    const value = revision[key]
    if (value === null || value === undefined || value === '') return []
    const display = key === 'sprayer_type' ? sprayerTypes[String(value)] ?? String(value)
      : key === 'pump_revision' ? 'Configurada'
        : `${String(value)}${unit ? ` ${unit}` : ''}`
    return [`${label}: ${display}`]
  })
}

function IdentityEditor({ kind, asset, onCancel, onSave, busy }: {
  kind: AssetKind; asset?: CatalogAsset; onCancel: () => void; onSave: (values: FormValues) => Promise<void>; busy: boolean
}) {
  const [values, setValues] = useState<FormValues>(() => Object.fromEntries(identityFields.map(f => [f.name, String(asset?.[f.name] ?? '')])))
  return <form className="space-y-4" onSubmit={e => { e.preventDefault(); void onSave(values) }}>
    <div className="grid gap-3 sm:grid-cols-2">
      {identityFields.map(field => <div key={field.name} className="space-y-1.5">
        <Label htmlFor={`asset-${field.name}`}>{field.label}{field.required ? ' *' : ''}</Label>
        <Input id={`asset-${field.name}`} required={field.required} value={values[field.name] ?? ''}
          onChange={event => setValues(prev => ({ ...prev, [field.name]: event.target.value }))} />
      </div>)}
    </div>
    <div className="space-y-1.5"><Label htmlFor="asset-notes">Notas</Label>
      <textarea id="asset-notes" rows={2} className="flex w-full rounded-md border bg-background px-3 py-2 text-sm" value={values.notes ?? asset?.notes ?? ''}
        onChange={event => setValues(prev => ({ ...prev, notes: event.target.value }))} />
    </div>
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={busy}>{asset ? 'Guardar datos generales' : `Registrar ${categories.find(c => c.key === kind)?.singular}`}</Button>
      <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
    </div>
  </form>
}

function TechnicalEditor({ kind, asset, pumps, nozzles, onCancel, onSave, busy }: {
  kind: AssetKind; asset: CatalogAsset; pumps: CatalogAsset[]; nozzles: CatalogAsset[];
  onCancel: () => void; onSave: (values: FormValues, sections: SectionDraft[]) => Promise<void>; busy: boolean
}) {
  const current = asset.latest_revision
  const startValues: FormValues = Object.fromEntries(technicalFields[kind].map(field => [field.name, String(current?.[field.name] ?? '')]))
  startValues.valid_from = localDate()
  startValues.change_reason = ''
  if (kind === 'sprayers') {
    startValues.sprayer_type = String(current?.sprayer_type ?? 'unknown')
    startValues.requires_pto = current?.requires_pto == null ? '' : String(current.requires_pto)
    startValues.requires_hydraulics = current?.requires_hydraulics == null ? '' : String(current.requires_hydraulics)
    startValues.pump_revision = String(current?.pump_revision ?? '')
  }
  const [values, setValues] = useState<FormValues>(startValues)
  const existingSections = Array.isArray(current?.sections) ? current.sections as Array<Record<string, unknown>> : []
  const [sections, setSections] = useState<SectionDraft[]>(() => existingSections.map(section => ({
    section_code: String(section.section_code ?? ''), label: String(section.label ?? ''), width_m: String(section.width_m ?? ''),
    nozzle_revision: String(section.nozzle_revision ?? ''), nozzle_count: String(section.nozzle_count ?? ''), spacing_mm: String(section.spacing_mm ?? ''),
  })))
  const nozzleRevisions = nozzles.filter(item => item.latest_revision?.id).map(item => ({ id: item.latest_revision!.id, label: `${item.name} · ${item.code}` }))
  const pumpRevisions = pumps.filter(item => item.latest_revision?.id).map(item => ({ id: item.latest_revision!.id, label: `${item.name} · ${item.code}` }))
  const setValue = (key: string, value: string) => setValues(prev => ({ ...prev, [key]: value }))
  const submit = (event: React.FormEvent) => { event.preventDefault(); void onSave(values, sections) }
  return <form className="space-y-4" onSubmit={submit}>
    {kind === 'sprayers' && <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5"><Label>Tipo de aspersora</Label><select required className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={values.sprayer_type} onChange={e => setValue('sprayer_type', e.target.value)}>
        <option value="unknown">Por determinar</option><option value="mounted">Montada</option><option value="trailed">Arrastrada</option><option value="self_propelled">Autopropulsada</option>
      </select></div>
      <div className="space-y-1.5"><Label>Bomba de catálogo</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={values.pump_revision} onChange={e => setValue('pump_revision', e.target.value)}>
        <option value="">Sin asignar</option>{pumpRevisions.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
      </select></div>
      <div className="space-y-1.5"><Label>¿Requiere toma de fuerza?</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={values.requires_pto} onChange={e => setValue('requires_pto', e.target.value)}>
        <option value="">Por determinar</option><option value="true">Sí</option><option value="false">No</option>
      </select></div>
      <div className="space-y-1.5"><Label>¿Requiere sistema hidráulico?</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={values.requires_hydraulics} onChange={e => setValue('requires_hydraulics', e.target.value)}>
        <option value="">Por determinar</option><option value="true">Sí</option><option value="false">No</option>
      </select></div>
    </div>}
    <div className="grid gap-3 sm:grid-cols-2">
      {technicalFields[kind].map(field => <div key={field.name} className="space-y-1.5">
        <Label htmlFor={`tech-${field.name}`}>{field.label}{field.unit ? ` (${field.unit})` : ''}</Label>
        <Input id={`tech-${field.name}`} type={field.type === 'number' ? 'number' : 'text'} step={field.type === 'number' ? 'any' : undefined}
          min={field.type === 'number' ? '0' : undefined} value={values[field.name] ?? ''}
          onChange={event => setValue(field.name, event.target.value)} />
      </div>)}
    </div>
    {kind === 'sprayers' && <div className="space-y-3 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">Secciones y boquillas</p><p className="text-xs text-muted-foreground">Configura las secciones conocidas; puedes dejar datos pendientes para completarlos después.</p></div>
        <Button type="button" size="sm" variant="outline" onClick={() => setSections(rows => [...rows, { section_code: '', label: '', width_m: '', nozzle_revision: '', nozzle_count: '', spacing_mm: '' }])}>Agregar sección</Button>
      </div>
      {sections.length === 0 ? <p className="text-xs text-muted-foreground">Aún no se capturaron detalles de sección.</p> : sections.map((section, index) => <div key={index} className="grid gap-2 rounded border p-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="space-y-1"><Label>Código de sección</Label><Input value={section.section_code} onChange={e => setSections(rows => rows.map((r, i) => i === index ? { ...r, section_code: e.target.value } : r))} /></div>
        <div className="space-y-1"><Label>Nombre / ubicación</Label><Input value={section.label} onChange={e => setSections(rows => rows.map((r, i) => i === index ? { ...r, label: e.target.value } : r))} /></div>
        <div className="space-y-1"><Label>Ancho (m)</Label><Input type="number" min="0" step="any" value={section.width_m} onChange={e => setSections(rows => rows.map((r, i) => i === index ? { ...r, width_m: e.target.value } : r))} /></div>
        <div className="space-y-1"><Label>Boquilla</Label><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={section.nozzle_revision} onChange={e => setSections(rows => rows.map((r, i) => i === index ? { ...r, nozzle_revision: e.target.value } : r))}>
          <option value="">Sin asignar</option>{nozzleRevisions.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
        </select></div>
        <div className="space-y-1"><Label>Número de boquillas</Label><Input type="number" min="0" step="1" value={section.nozzle_count} onChange={e => setSections(rows => rows.map((r, i) => i === index ? { ...r, nozzle_count: e.target.value } : r))} /></div>
        <div className="space-y-1"><Label>Espaciamiento (mm)</Label><Input type="number" min="0" step="any" value={section.spacing_mm} onChange={e => setSections(rows => rows.map((r, i) => i === index ? { ...r, spacing_mm: e.target.value } : r))} /></div>
        <Button type="button" variant="ghost" size="sm" className="justify-self-start text-destructive" onClick={() => setSections(rows => rows.filter((_, i) => i !== index))}>Quitar sección</Button>
      </div>)}
    </div>}
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5"><Label>Vigente desde</Label><Input type="date" required value={values.valid_from} onChange={e => setValue('valid_from', e.target.value)} /></div>
      <div className="space-y-1.5"><Label>Motivo del cambio</Label><Input value={values.change_reason} onChange={e => setValue('change_reason', e.target.value)} placeholder="Opcional" /></div>
    </div>
    <p className="text-xs text-muted-foreground">Se guardará una nueva versión. Las especificaciones anteriores conservarán su historial.</p>
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>Guardar nueva versión</Button><Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button></div>
  </form>
}

function AssetRows({ kind, items, canManage, onEdit, onRevision, onHistory, onArchive }: {
  kind: AssetKind; items: CatalogAsset[]; canManage: boolean; onEdit: (item: CatalogAsset) => void; onRevision: (item: CatalogAsset) => void; onHistory: (item: CatalogAsset) => void; onArchive: (item: CatalogAsset) => void
}) {
  if (!items.length) return <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No hay equipos registrados en este catálogo.</div>
  return <div className="space-y-3">{items.map(item => <Card key={item.id}>
    <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{item.name}</h3><Badge variant={item.is_active ? 'secondary' : 'outline'}>{item.is_active ? 'Activo' : 'Archivado'}</Badge>
          <Badge variant={item.technical_status === 'registrado' ? 'default' : 'outline'}>{item.technical_status === 'registrado' ? 'Ficha completa' : 'Ficha incompleta'}</Badge></div>
        <p className="text-sm text-muted-foreground">{item.code}{item.manufacturer ? ` · ${item.manufacturer}` : ''}{item.model_name ? ` · ${item.model_name}` : ''}{item.serial_number ? ` · Serie ${item.serial_number}` : ''}</p>
        {item.latest_revision && <p className="text-xs text-muted-foreground">Versión técnica {String(item.latest_revision.revision)} · vigente desde {String(item.latest_revision.valid_from)}</p>}
        {assetTechnicalSummary(kind, item).length > 0 && <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">{assetTechnicalSummary(kind, item).map(summary => <span key={summary}>{summary}</span>)}</div>}
        {!!item.missing_technical_fields?.length && <p className="text-xs text-amber-700 dark:text-amber-300">Pendiente: {item.missing_technical_fields.join(' · ')}</p>}
      </div>
      {canManage && <div className="flex shrink-0 flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => onRevision(item)}>Nueva ficha técnica</Button>
        <Button size="sm" variant="outline" onClick={() => onHistory(item)}>Ver historial</Button>
        <Button size="sm" variant="outline" onClick={() => onEdit(item)}>Editar identificación</Button>
        {item.is_active && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onArchive(item)}>Archivar</Button>}
      </div>}
    </CardContent>
  </Card>)}</div>
}

export function AspersionEquipmentCatalog({ tenantId }: { tenantId: string }) {
  const queryClient = useQueryClient()
  const roleLevel = useAuthStore(state => state.user?.role_level ?? 0)
  const canManage = roleLevel >= 4
  const catalog = useAspersionCatalog(tenantId)
  const [category, setCategory] = useState<AssetKind | 'combinations'>('tractors')
  const [editing, setEditing] = useState<{ kind: AssetKind; asset?: CatalogAsset } | null>(null)
  const [revisionTarget, setRevisionTarget] = useState<{ kind: AssetKind; asset: CatalogAsset } | null>(null)
  const [showCombinationForm, setShowCombinationForm] = useState(false)
  const [history, setHistory] = useState<{ title: string; rows: TechnicalRevision[] } | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [comboValues, setComboValues] = useState({ tractor: '', sprayer: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const lists = useMemo<Record<AssetKind, CatalogAsset[]>>(() => ({
    tractors: catalog.tractors.data ?? [], sprayers: catalog.sprayers.data ?? [],
    pumps: catalog.pumps.data ?? [], nozzles: catalog.nozzles.data ?? [],
  }), [catalog.tractors.data, catalog.sprayers.data, catalog.pumps.data, catalog.nozzles.data])
  const combinations = catalog.combinations.data ?? []
  const loading = [catalog.tractors, catalog.sprayers, catalog.pumps, catalog.nozzles, catalog.combinations].some(q => q.isLoading)
  const queryError = category === 'combinations' ? catalog.combinations.error : catalog[category].error
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['aspersion-assets', tenantId] })

  async function saveIdentity(kind: AssetKind, asset: CatalogAsset | undefined, values: FormValues) {
    setBusy(true); setError('')
    try {
      const body = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''))
      await aspersionRequest(tenantId, `${kind}/${asset ? `${asset.id}/` : ''}`, asset ? 'PATCH' : 'POST', body)
      await invalidate(); setEditing(null); toast.success(asset ? 'Identificación actualizada' : 'Equipo registrado')
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar el equipo.') }
    finally { setBusy(false) }
  }

  async function saveRevision(kind: AssetKind, asset: CatalogAsset, values: FormValues, sections: SectionDraft[]) {
    setBusy(true); setError('')
    try {
      const body: Record<string, unknown> = { valid_from: values.valid_from, change_reason: values.change_reason }
      for (const field of technicalFields[kind]) {
        const value = values[field.name]
        if (value !== undefined && value !== '') body[field.name] = value
      }
      if (kind === 'sprayers') {
        body.sprayer_type = values.sprayer_type || 'unknown'
        body.requires_pto = values.requires_pto === '' ? null : values.requires_pto === 'true'
        body.requires_hydraulics = values.requires_hydraulics === '' ? null : values.requires_hydraulics === 'true'
        body.pump_revision = values.pump_revision || null
        body.sections = sections.filter(row => row.section_code.trim()).map(row => ({
          section_code: row.section_code.trim(), label: row.label, width_m: row.width_m || null,
          nozzle_revision: row.nozzle_revision || null, nozzle_count: row.nozzle_count || null,
          spacing_mm: row.spacing_mm || null,
        }))
      }
      await aspersionRequest(tenantId, `${kind}/${asset.id}/revisions/`, 'POST', body)
      await invalidate(); setRevisionTarget(null); toast.success('Nueva versión técnica guardada')
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar la versión técnica.') }
    finally { setBusy(false) }
  }

  async function archive(kind: AssetKind, asset: CatalogAsset) {
    if (!window.confirm(`¿Archivar ${asset.name}? El registro y su historial se conservarán.`)) return
    setBusy(true); setError('')
    try { await aspersionRequest(tenantId, `${kind}/${asset.id}/`, 'PATCH', { is_active: false }); await invalidate(); toast.success('Equipo archivado') }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo archivar el equipo.') }
    finally { setBusy(false) }
  }

  async function saveCombination(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await aspersionRequest(tenantId, 'combinations/', 'POST', { tractor: comboValues.tractor, sprayer: comboValues.sprayer })
      await invalidate(); setShowCombinationForm(false); setComboValues({ tractor: '', sprayer: '' }); toast.success('Combinación registrada y evaluada')
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar la combinación.') }
    finally { setBusy(false) }
  }

  async function revalidate(combo: EquipmentCombination) {
    setBusy(true); setError('')
    try {
      await aspersionRequest(tenantId, `combinations/${combo.id}/validar/`, 'POST', { valid_from: localDate(), change_reason: 'Validación técnica de componentes vigentes' })
      await invalidate(); toast.success('Compatibilidad actualizada')
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo validar la combinación.') }
    finally { setBusy(false) }
  }

  async function openHistory(resource: string, id: string, title: string) {
    setHistoryLoading(true); setError(''); setHistory({ title, rows: [] })
    try {
      const rows = await aspersionRequest<TechnicalRevision[]>(tenantId, `${resource}/${id}/${resource === 'combinations' ? 'revisiones/' : 'revisions/'}`)
      setHistory({ title, rows })
    } catch (e) {
      setHistory(null); setError(e instanceof Error ? e.message : 'No se pudo cargar el historial.')
    } finally { setHistoryLoading(false) }
  }

  const heading = categories.find(row => row.key === category)
  const selectedQuery = category === 'combinations' ? undefined : catalog[category]
  const currentItems = category === 'combinations' ? [] : lists[category]

  return <section className="space-y-5" aria-labelledby="aspersion-catalog-title">
    <Card>
      <CardHeader className="pb-4"><CardTitle id="aspersion-catalog-title">Catálogo de maquinaria</CardTitle>
        <CardDescription>Administra tractores, aspersoras y componentes de esta organización. Los cambios técnicos crean versiones históricas; puedes guardar fichas incompletas y terminarlas después.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <nav aria-label="Catálogos de maquinaria" className="flex flex-wrap gap-2 border-b pb-4">
          {categories.map(row => <Button key={row.key} size="sm" variant={category === row.key ? 'default' : 'outline'} onClick={() => { setCategory(row.key); setEditing(null); setRevisionTarget(null); setHistory(null); setShowCombinationForm(false); setError('') }}>{row.label}</Button>)}
        </nav>
        {error && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</div>}
        {queryError && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">No se pudo cargar el catálogo. {(queryError as Error).message}</div>}
        {loading && <p className="py-4 text-sm text-muted-foreground">Cargando datos de la organización…</p>}

        {category !== 'combinations' && <>
          {!editing && !revisionTarget && canManage && <Button onClick={() => setEditing({ kind: category })}>Agregar {heading?.singular}</Button>}
          {editing && <Card className="border-primary/30"><CardHeader className="pb-3"><CardTitle className="text-base">{editing.asset ? 'Editar identificación' : heading?.createTitle}</CardTitle><CardDescription>La organización seleccionada es propietaria de este registro.</CardDescription></CardHeader><CardContent>
            <IdentityEditor key={`${editing.kind}:${editing.asset?.id ?? 'new'}`} kind={editing.kind} asset={editing.asset} busy={busy} onCancel={() => setEditing(null)} onSave={values => saveIdentity(editing.kind, editing.asset, values)} />
          </CardContent></Card>}
          {revisionTarget && <Card className="border-primary/30"><CardHeader className="pb-3"><CardTitle className="text-base">Ficha técnica · {revisionTarget.asset.name}</CardTitle><CardDescription>Los datos que no conozcas pueden quedarse vacíos. No se modificarán las mediciones originales de aspersión.</CardDescription></CardHeader><CardContent>
            <TechnicalEditor key={`${revisionTarget.kind}:${revisionTarget.asset.id}`} kind={revisionTarget.kind} asset={revisionTarget.asset} pumps={lists.pumps} nozzles={lists.nozzles} busy={busy}
              onCancel={() => setRevisionTarget(null)} onSave={(values, sections) => saveRevision(revisionTarget.kind, revisionTarget.asset, values, sections)} />
          </CardContent></Card>}
          {!editing && !revisionTarget && !loading && <AssetRows kind={category} items={currentItems} canManage={canManage} onEdit={asset => setEditing({ kind: category, asset })}
            onRevision={asset => { setError(''); setRevisionTarget({ kind: category, asset }) }} onHistory={asset => void openHistory(category, asset.id, asset.name)} onArchive={asset => void archive(category, asset)} />}
        </>}

        {category === 'combinations' && <div className="space-y-4">
          {!showCombinationForm && canManage && <Button onClick={() => setShowCombinationForm(true)}>Agregar combinación</Button>}
          {showCombinationForm && <Card className="border-primary/30"><CardHeader className="pb-3"><CardTitle className="text-base">Nueva combinación</CardTitle><CardDescription>La pareja se registra una vez. El equipo puede reutilizarse en otras combinaciones.</CardDescription></CardHeader><CardContent>
            <form className="grid gap-3 md:grid-cols-2" onSubmit={saveCombination}>
              <div className="space-y-1.5"><Label>Tractor</Label><select required className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={comboValues.tractor} onChange={e => setComboValues(v => ({ ...v, tractor: e.target.value }))}>
                <option value="">Selecciona un tractor</option>{lists.tractors.filter(v => v.is_active).map(item => <option key={item.id} value={item.id}>{item.name} · {item.code}</option>)}
              </select></div>
              <div className="space-y-1.5"><Label>Aspersora</Label><select required className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={comboValues.sprayer} onChange={e => setComboValues(v => ({ ...v, sprayer: e.target.value }))}>
                <option value="">Selecciona una aspersora</option>{lists.sprayers.filter(v => v.is_active).map(item => <option key={item.id} value={item.id}>{item.name} · {item.code}</option>)}
              </select></div>
              <div className="flex flex-wrap gap-2 md:col-span-2"><Button type="submit" disabled={busy || !lists.tractors.length || !lists.sprayers.length}>Guardar combinación</Button><Button type="button" variant="outline" onClick={() => setShowCombinationForm(false)}>Cancelar</Button></div>
            </form>
          </CardContent></Card>}
          {selectedQuery?.isError && <p className="text-sm text-destructive">No se pudieron cargar los activos.</p>}
          {combinations.length === 0 && !loading ? <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No hay combinaciones registradas.</div> : <div className="space-y-3">{combinations.map(combo => <Card key={combo.id}><CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{combo.tractor_name} + {combo.sprayer_name}</h3><Badge variant={combo.latest_revision?.compatibility_status === 'compatible' ? 'default' : combo.latest_revision?.compatibility_status === 'incompatible' ? 'destructive' : 'outline'}>{statusLabel(combo.latest_revision?.compatibility_status ?? 'unverified')}</Badge></div>
              {combo.latest_revision?.compatibility_findings?.length ? <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{combo.latest_revision.compatibility_findings.map((finding, i) => <li key={i}>{finding}</li>)}</ul> : <p className="text-sm text-muted-foreground">La combinación aún no cuenta con suficientes datos para validar compatibilidad.</p>}
            </div><div className="flex flex-wrap gap-2">{canManage && <Button size="sm" variant="outline" disabled={busy} onClick={() => void revalidate(combo)}>Volver a validar</Button>}
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void openHistory('combinations', combo.id, `${combo.tractor_name} + ${combo.sprayer_name}`)}>Ver historial</Button></div>
          </CardContent></Card>)}</div>}
        </div>}
        {history && <Card className="border-muted-foreground/20">
          <CardHeader className="pb-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><CardTitle className="text-base">Historial · {history.title}</CardTitle><CardDescription>Las versiones anteriores se conservan con su vigencia y motivo.</CardDescription></div><Button size="sm" variant="ghost" onClick={() => setHistory(null)}>Cerrar historial</Button></div></CardHeader>
          <CardContent className="space-y-3">
            {historyLoading ? <p className="text-sm text-muted-foreground">Cargando historial…</p>
              : history.rows.length === 0 ? <p className="text-sm text-muted-foreground">Aún no hay revisiones técnicas registradas.</p>
                : history.rows.map(row => <div key={row.id} className="rounded-md border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">Versión {row.revision}{row.compatibility_status ? ` · ${statusLabel(row.compatibility_status as 'compatible' | 'incompatible' | 'unverified')}` : ''}</p><p className="text-xs text-muted-foreground">{row.valid_from}{row.valid_until ? ` – ${row.valid_until}` : ' · vigente'}</p></div>
                  {row.change_reason && <p className="mt-1 text-sm text-muted-foreground">{row.change_reason}</p>}
                  {Array.isArray(row.compatibility_findings) && <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{(row.compatibility_findings as string[]).map((finding, i) => <li key={i}>{finding}</li>)}</ul>}
                  <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(row).filter(([key, value]) => !['id', 'revision', 'valid_from', 'valid_until', 'change_reason', 'created_at', 'updated_at', 'compatibility_status', 'compatibility_findings', 'tractor_revision', 'sprayer_revision'].includes(key) && value !== null && value !== '').map(([key, value]) => <div key={key} className="flex min-w-0 gap-1 text-xs"><dt className="shrink-0 text-muted-foreground">{revisionLabels[key] ?? key}:</dt><dd className="truncate">{typeof value === 'boolean' ? value ? 'Sí' : 'No' : Array.isArray(value) ? `${value.length} elementos` : typeof value === 'object' ? 'Configuración capturada' : String(value)}</dd></div>)}</dl>
                  {!!row.sections && Array.isArray(row.sections) && <p className="mt-2 text-xs text-muted-foreground">Secciones con detalle: {row.sections.length}</p>}
                </div>)}
          </CardContent>
        </Card>}
      </CardContent>
    </Card>
  </section>
}
