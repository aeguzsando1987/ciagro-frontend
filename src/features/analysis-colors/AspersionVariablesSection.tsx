import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { AspersionEquipmentCatalog } from './AspersionEquipmentCatalog'
import { LayerVariablesSection } from './LayerVariablesSection'

type AspersionSection = 'appearance' | 'equipment'

export function AspersionVariablesSection({ tenantId }: { tenantId: string }) {
  const [section, setSection] = useState<AspersionSection>('appearance')
  return <div className="space-y-4">
    <nav aria-label="Configuración de aspersión" className="flex flex-wrap gap-2 border-b pb-3">
      <Button type="button" size="sm" variant={section === 'appearance' ? 'default' : 'outline'} aria-current={section === 'appearance' ? 'page' : undefined} onClick={() => setSection('appearance')}>
        Colores y rangos
      </Button>
      <Button type="button" size="sm" variant={section === 'equipment' ? 'default' : 'outline'} aria-current={section === 'equipment' ? 'page' : undefined} onClick={() => setSection('equipment')}>
        Catálogo de maquinaria
      </Button>
    </nav>
    {section === 'appearance'
      ? <LayerVariablesSection key={`aspersion-colors:${tenantId}`} activeKind="aspersion" tenantId={tenantId} />
      : <AspersionEquipmentCatalog tenantId={tenantId} />}
  </div>
}
