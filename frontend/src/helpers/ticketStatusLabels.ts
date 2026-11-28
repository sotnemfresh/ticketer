import type { TicketStatus } from "@/types/ticket"

export const ticketStatusLabels: Record<TicketStatus, string> = {
    new: "New",
    open: "In progress",
    pending: "With client",
    "on-hold": "At local government",
    solved: "Done",
    closed: "Closed",
}
