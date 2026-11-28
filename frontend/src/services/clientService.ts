import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Client } from '../types/user'
import { apiClient } from './apiClient'

const CLIENT_URL = '/clients'

export type ClientFormData = {
  name: string
  phone: string
  email: string
  address: string
}

async function getClients(): Promise<Client[]> {
  try {
    return await apiClient(CLIENT_URL)
  } catch {
    throw new Error('Failed to fetch clients')
  }
}

function toPayload(data: ClientFormData) {
  return {
    name: data.name.trim(),
    phone: data.phone.trim() || null,
    email: data.email.trim() || null,
    address: data.address.trim() || null,
  }
}

async function postClient(data: ClientFormData): Promise<Client> {
  return apiClient(CLIENT_URL, { method: 'POST', body: JSON.stringify(toPayload(data)) })
}

async function patchClient({ id, ...data }: ClientFormData & { id: number }): Promise<Client> {
  return apiClient(`${CLIENT_URL}/${id}`, { method: 'PATCH', body: JSON.stringify(toPayload(data)) })
}

export function useClients(enabled = true) {
  return useQuery({
    queryKey: ['clients'],
    queryFn: getClients,
    enabled,
  })
}

export function useSaveClient() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: ClientFormData & { id?: number }) =>
      data.id === undefined ? postClient(data) : patchClient({ ...data, id: data.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['ticket'] })
    },
  })
}
