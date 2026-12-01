import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithQueryClient } from '@/test/test-utils'
import { AspersionEquipmentCatalog } from './AspersionEquipmentCatalog'

vi.mock('./aspersionCatalogApi', () => {
  const empty = { data: [], isLoading: false, error: null, isError: false }
  return {
    aspersionRequest: vi.fn(),
    useAspersionCatalog: vi.fn(() => ({
      tractors: empty, sprayers: empty, pumps: empty, nozzles: empty, combinations: empty,
    })),
  }
})

vi.mock('@/features/auth/useAuthStore', () => ({
  useAuthStore: (selector: (state: { user: { role_level: number } }) => unknown) => selector({ user: { role_level: 4 } }),
}))

describe('AspersionEquipmentCatalog', () => {
  it('organiza los catálogos por tipo y permite iniciar el registro de una aspersora', () => {
    renderWithQueryClient(<AspersionEquipmentCatalog tenantId="org-test" />)

    expect(screen.getByRole('heading', { name: 'Catálogo de maquinaria' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tractores' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Bombas' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Aspersoras' }))
    fireEvent.click(screen.getByRole('button', { name: 'Agregar aspersora' }))

    expect(screen.getByLabelText('Código *')).toBeTruthy()
    expect(screen.getByLabelText('Número de serie')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Nueva aspersora' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Registrar aspersora' })).toBeTruthy()
  })

  it('usa el artículo femenino en los títulos de bombas y boquillas', () => {
    renderWithQueryClient(<AspersionEquipmentCatalog tenantId="org-test" />)

    fireEvent.click(screen.getByRole('button', { name: 'Bombas' }))
    fireEvent.click(screen.getByRole('button', { name: 'Agregar bomba' }))
    expect(screen.getByRole('heading', { name: 'Nueva bomba' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    fireEvent.click(screen.getByRole('button', { name: 'Boquillas' }))
    fireEvent.click(screen.getByRole('button', { name: 'Agregar boquilla' }))
    expect(screen.getByRole('heading', { name: 'Nueva boquilla' })).toBeTruthy()
  })

  it('permite consultar las combinaciones como catálogo independiente', () => {
    renderWithQueryClient(<AspersionEquipmentCatalog tenantId="org-test" />)
    fireEvent.click(screen.getByRole('button', { name: 'Combinaciones' }))
    expect(screen.getByRole('button', { name: 'Agregar combinación' })).toBeTruthy()
    expect(screen.getByText('No hay combinaciones registradas.')).toBeTruthy()
  })
})
