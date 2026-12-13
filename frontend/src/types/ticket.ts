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
    isProject?: boolean
    parentId?: number | null
    ccEmails?: string[]
}

export interface Ticket {
    id: number
    subject: string
    description: string | null
    status: TicketStatus
    priority: TicketPriority
    location?: string | null
    isProject?: boolean
    parentId?: number | null
    parent?: { id: number; subject: string; isProject: boolean } | null
    _count?: { tasks: number }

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

export interface LinkedTask {
    id: number
    subject: string
    status: string
    priority: string
    assignee: { id: number; name: string } | null
}