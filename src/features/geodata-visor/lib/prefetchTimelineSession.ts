import type { QueryClient } from '@tanstack/react-query'
import type { VisorSession } from '../types'
import { aspersionPointsQueryOptions } from '@/features/task-manager/hooks/useAspersionPoints'
import { aspersionSessionStatsQueryOptions } from '@/features/task-manager/hooks/useAspersionSessionStats'
import { aspersionVariableStatsQueryOptions } from '@/features/task-manager/hooks/useAspersionVariableStats'
import { phytoCheckPointsQueryOptions } from '@/features/task-manager/hooks/usePhytoCheckPoints'
import { phytoSessionStatsQueryOptions } from '@/features/task-manager/hooks/usePhytoSessionStats'
import { plotGeometryQueryOptions } from '@/features/task-manager/hooks/usePlotGeometry'
import { ndviPointsQueryOptions } from '../hooks/useNdviPoints'
import { ndviSessionVariableConfigQueryOptions } from '../hooks/useNdviVariableConfig'
import { ndviVariableStatsQueryOptions } from '@/features/task-manager/hooks/useNdviVariableStats'
import { ndviSessionDetailQueryOptions } from '@/features/task-manager/hooks/useNdviSessionDetail'
import { soilMapPointsQueryOptions } from '@/features/task-manager/hooks/useSoilMapPoints'
import { soilMapVariableStatsQueryOptions, buildLayerCountMap } from '@/features/task-manager/hooks/useSoilMapVariableStats'
import { soilMapLayerDataQueryOptions } from '@/features/task-manager/hooks/useSoilMapLayerValues'
import { SOIL_MAP_LAYERS } from '@/features/task-manager/lib/soilMapLayers'
import { yieldMapPointsQueryOptions } from '@/features/yield-map/hooks/useYieldMapPoints'
import { yieldMapStatsQueryOptions } from '@/features/yield-map/hooks/useYieldMapStats'
import { plantingMapSessionDetailQueryOptions } from '@/features/planting-map/hooks/usePlantingMapSessionDetail'
import { plantingMapStatsQueryOptions } from '@/features/planting-map/hooks/usePlantingMapStats'
import { plantingLayerValuesQueryOptions } from '@/features/planting-map/hooks/usePlantingLayerValues'
import { PLANTING_MAP_LAYERS } from '@/features/planting-map/lib/plantingMapLayers'
import type { PlantingLayerKey } from '@/features/planting-map/types'
import { readPersistentMapLayer } from './usePersistentMapLayer'

type PrefetchScope = {
  tenantId?: string
  dcId?: string
}

/** Carga en caché los datos que el mapa de la siguiente sesión necesita antes de seleccionarla. */
export async function prefetchTimelineSession(
  queryClient: QueryClient,
  session: VisorSession,
  plotId: string,
  scope: PrefetchScope,
) {
  const id = session.id
  const plotGeometry = plotGeometryQueryOptions(plotId)

  switch (session.kind) {
    case 'aspersion': {
      const required = queryClient.fetchQuery(aspersionPointsQueryOptions(id))
      const optional = Promise.all([
        queryClient.prefetchQuery(plotGeometry),
        queryClient.prefetchQuery(aspersionSessionStatsQueryOptions(id)),
        queryClient.prefetchQuery(aspersionVariableStatsQueryOptions(id)),
      ])
      await Promise.all([required, optional])
      return
    }
    case 'phyto': {
      const required = queryClient.fetchQuery(phytoCheckPointsQueryOptions(id))
      const optional = Promise.all([
        queryClient.prefetchQuery(plotGeometry),
        queryClient.prefetchQuery(phytoSessionStatsQueryOptions(id)),
      ])
      await Promise.all([required, optional])
      return
    }
    case 'ndvi': {
      const required = Promise.all([
        queryClient.fetchQuery(ndviPointsQueryOptions(id)),
        queryClient.fetchQuery(plotGeometry),
      ])
      const optional = Promise.all([
        queryClient.prefetchQuery(ndviSessionVariableConfigQueryOptions(id, scope)),
        queryClient.prefetchQuery(ndviVariableStatsQueryOptions(id)),
        queryClient.prefetchQuery(ndviSessionDetailQueryOptions(id)),
      ])
      await Promise.all([required, optional])
      return
    }
    case 'soil_map': {
      const [stats] = await Promise.all([
        queryClient.fetchQuery(soilMapVariableStatsQueryOptions(id)),
        queryClient.fetchQuery(soilMapPointsQueryOptions(id)),
        queryClient.prefetchQuery(plotGeometry),
      ])
      const layerCounts = buildLayerCountMap(stats)
      const allowedIndices = SOIL_MAP_LAYERS.map((_, index) => index)
      const preferredIndex = readPersistentMapLayer(
        'soil-layer', scope.tenantId ?? scope.dcId, plotId, 0, allowedIndices,
      )
      const firstAvailableIndex = SOIL_MAP_LAYERS.findIndex(
        (layer) => (layerCounts.get(layer.field) ?? 0) > 0,
      )
      const chosenIndex = (layerCounts.get(SOIL_MAP_LAYERS[preferredIndex]!.field) ?? 0) > 0
        ? preferredIndex
        : firstAvailableIndex
      const chosenLayer = chosenIndex >= 0 ? SOIL_MAP_LAYERS[chosenIndex] : undefined
      if (chosenLayer) {
        await queryClient.fetchQuery(soilMapLayerDataQueryOptions(id, chosenLayer.field))
      }
      return
    }
    case 'yield_map': {
      await Promise.all([
        queryClient.fetchQuery(yieldMapPointsQueryOptions(id)),
        queryClient.fetchQuery(yieldMapStatsQueryOptions(id)),
        queryClient.prefetchQuery(plotGeometry),
      ])
      return
    }
    case 'planting_map': {
      const [detail, stats] = await Promise.all([
        queryClient.fetchQuery(plantingMapSessionDetailQueryOptions(id)),
        queryClient.fetchQuery(plantingMapStatsQueryOptions(id)),
        queryClient.prefetchQuery(plotGeometry),
      ])
      const availableSource = detail.available_layers.length > 0
        ? detail.available_layers
        : stats.available_layers
      const available = PLANTING_MAP_LAYERS
        .map((layer) => layer.key)
        .filter((key) => availableSource.includes(key))
      const allowed = PLANTING_MAP_LAYERS.map((layer) => layer.key)
      const preferredKey = readPersistentMapLayer<PlantingLayerKey>(
        'planting-layer', scope.tenantId, plotId, 'density', allowed,
      )
      const activeKey = available.includes(preferredKey)
        ? preferredKey
        : available[0]
      if (activeKey) {
        await queryClient.fetchQuery(plantingLayerValuesQueryOptions(id, activeKey))
      }
    }
  }
}
