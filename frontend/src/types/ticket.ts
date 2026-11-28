import type { Client, User } from "./user";

export type TicketStatus = 'open' | 'new' | 'pending' | 'on-hold' | 'closed' | 'solved'

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'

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

export interface TicketUpdateChanges {
    subject?: string
    status?: TicketStatus
    priority?: TicketPriority
    assigneeId?: number | null
    requesterId?: number
    location?: string
    ccEmails?: string[]
}

export interface Ticket {
    id: number
    subject: string
    description: string | null
    status: TicketStatus
    priority: TicketPriority
    location?: string | null

    requester?: Pick<Client, 'id' | 'name' | 'email'> & Partial<Pick<Client, 'phone' | 'address'>>
    assignee?: User
    ccRecipients?: TicketCcRecipient[]

    createdAt: Date
    updatedAt?: Date
}

export interface TicketHistoryEntry {
    id: number
    field: string
    oldValue: string | null
    newValue: string | null
    createdAt: string
    user: { id: number; name: string }
}