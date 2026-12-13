export interface TicketCcRecipient {
    id: number
    email: string
    userId: number | null
    user: {
        id: number
        name: string
        email: string | null
    } | null
}

export interface Ticket {
  id: number;
  subject: string;
  description: string | null;
  status: string;
  priority: string;
  createdAt: Date;
  updatedAt?: Date;
  ccRecipients?: TicketCcRecipient[]
}

export const statusMap = {
  OPEN: 'OPEN',
  NEW: 'NEW',
  PENDING: 'PENDING',
  ON_HOLD: 'ON_HOLD',
  CLOSED: 'CLOSED',
  SOLVED: 'SOLVED',
} as const

export const priorityMap = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
} as const

export function parseStatus(value: unknown) {
  return typeof value === 'string' && Object.hasOwn(statusMap, value)
    ? statusMap[value as keyof typeof statusMap]
    : undefined
}

export function parsePriority(value: unknown) {
  return typeof value === 'string' && Object.hasOwn(priorityMap, value)
    ? priorityMap[value as keyof typeof priorityMap]
    : undefined
}

export type CreateTicketBody = {
  subject?: string
  description?: string
  status?: keyof typeof statusMap
  priority?: keyof typeof priorityMap
  requesterId?: number
  assigneeId?: number | null
  location?: string | null
}

export type UpdateTicketBody = {
  subject?: string
  status?: keyof typeof statusMap
  priority?: keyof typeof priorityMap
  assigneeId?: number | null
  requesterId?: number
  location?: string | null
  isProject?: boolean
  parentId?: number | null
  ccEmails?: string[]
}

export type SubmitTicketUpdateBody = {
  changes?: UpdateTicketBody
  message?: string
  messageHtml?: string
  messageType?: 'OUTBOUND' | 'INTERNAL_NOTE'
}