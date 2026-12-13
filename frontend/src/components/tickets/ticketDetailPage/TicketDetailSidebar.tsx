import { useState } from "react"
import { TicketStatusBadge } from "../TicketStatusBadge"
import { Pencil, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import type { Ticket, TicketPriority } from "@/types/ticket"
import { isStaffAssignee, type Client, type User } from "@/types/user"
import { SidebarCombobox } from "@/components/tickets/ticketDetailPage/SidebarCombobox"
import { ClientFormDialog } from "@/components/tickets/ClientFormDialog"
import { TicketProjectFields } from "./TicketProjectFields"

type AssigneeOption = Pick<User, "name" | "email"> & { id: number | null }

const unassignedOption: AssigneeOption = { id: null, name: "Unassigned", email: "" }
const priorityOptions: { label: string; value: TicketPriority }[] = [
    { label: "Low", value: "low" },
    { label: "Medium", value: "medium" },
    { label: "High", value: "high" },
    { label: "Urgent", value: "urgent" },
]

function filterUser(user: Pick<User, "name" | "email">, query: string) {
    const search = query.trim().toLowerCase()
    return user.name.toLowerCase().includes(search) || (user.email ?? "").toLowerCase().includes(search)
}

function UserOptionLabel({ name, email }: Pick<User, "name" | "email">) {
    return (
        <div className="min-w-0 py-0.5">
            <div className="wrap-break-word text-sm font-medium">{name}</div>
            {email && <div className="break-all text-xs text-muted-foreground">{email}</div>}
        </div>
    )
}

interface TicketDetailSidebarProps {
    ticket: Ticket
    tickets: Ticket[]
    users: User[]
    clients: Client[]
    priority: TicketPriority
    requesterId?: number
    assigneeId: number | null
    location: string
    isProject: boolean
    parentId: number | null
    onRequesterChange: (requesterId: number) => void
    onAssigneeChange: (assigneeId: number | null) => void
    onPriorityChange: (priority: TicketPriority) => void
    onLocationChange: (location: string) => void
    onProjectChange: (isProject: boolean) => void
    onParentChange: (parentId: number | null) => void
}

function ContactLine({ label, value }: { label: string; value?: string | null }) {
    return (
        <div className="text-xs">
            <span className="text-muted-foreground">{label}: </span>
            <span className="break-all">{value || "—"}</span>
        </div>
    )
}

export default function TicketDetailSidebar({
    ticket,
    tickets,
    users,
    clients,
    priority,
    requesterId,
    assigneeId,
    location,
    isProject,
    parentId,
    onRequesterChange,
    onAssigneeChange,
    onPriorityChange,
    onLocationChange,
    onProjectChange,
    onParentChange,
}: TicketDetailSidebarProps) {
    const [clientDialog, setClientDialog] = useState<"create" | "edit" | null>(null)
    const client = clients.find((item) => item.id === requesterId) ?? null
    // Older tickets may still have a staff member as requester; show them read-only.
    const legacyRequester = !client && ticket.requester?.id === requesterId ? ticket.requester : null
    const assigneeOptions: AssigneeOption[] = [
        unassignedOption,
        ...users.filter(isStaffAssignee),
    ]
    const assignee = assigneeOptions.find((user) => user.id === assigneeId) ?? null

    return (
        <Field>
            <div className="flex items-center gap-2 pb-2">
                <TicketStatusBadge status={ticket.status} />
                <span className="text-sm font-medium">Ticket #{ticket.id}</span>
            </div>
            <SidebarCombobox<Client>
                id="sidebar-requester"
                label="Client"
                items={clients}
                value={client}
                onValueChange={(selected) => {
                    if (selected !== null) onRequesterChange(selected.id)
                }}
                getLabel={(item) => item.name}
                getKey={(item) => String(item.id)}
                filter={filterUser}
                placeholder={legacyRequester ? legacyRequester.name : "Search clients"}
                emptyMessage="No clients found."
                renderItem={(item) => <UserOptionLabel name={item.name} email={item.email} />}
                footer={
                    <Button type="button" variant="ghost" size="sm" className="w-full justify-start" onClick={() => setClientDialog("create")}>
                        <UserPlus />
                        Add client
                    </Button>
                }
            />
            <div className="space-y-1">
                <ContactLine label="Phone" value={client?.phone} />
                <ContactLine label="Email" value={client?.email ?? legacyRequester?.email} />
                <ContactLine label="Address" value={client?.address} />
                {client && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setClientDialog("edit")}>
                        <Pencil />
                        Edit contact
                    </Button>
                )}
            </div>
            <ClientFormDialog
                open={clientDialog !== null}
                onOpenChange={(open) => { if (!open) setClientDialog(null) }}
                client={clientDialog === "edit" && client ? client : undefined}
                onSaved={(saved) => { if (clientDialog === "create") onRequesterChange(saved.id) }}
            />

            <FieldLabel htmlFor="sidebar-location">Project location</FieldLabel>
            <Input
                id="sidebar-location"
                maxLength={500}
                placeholder="Site address"
                value={location}
                onChange={(event) => onLocationChange(event.target.value)}
            />
            <Separator />
            <TicketProjectFields
                ticket={ticket}
                tickets={tickets}
                isProject={isProject}
                parentId={parentId}
                onProjectChange={onProjectChange}
                onParentChange={onParentChange}
            />
            <Separator />
            <SidebarCombobox<AssigneeOption>
                id="sidebar-assignee"
                label="Assignee"
                items={assigneeOptions}
                value={assignee}
                onValueChange={(user) => onAssigneeChange(user?.id ?? null)}
                getLabel={(user) => user.name}
                getKey={(user) => user.id === null ? "unassigned" : String(user.id)}
                filter={filterUser}
                placeholder="Search name or email"
                emptyMessage="No users found."
                renderItem={(user) => <UserOptionLabel name={user.name} email={user.email} />}
                showClear
            />
            <Separator />

            <SidebarCombobox<(typeof priorityOptions)[number]>
                id="sidebar-priority"
                label="Priority"
                items={priorityOptions}
                value={priorityOptions.find((option) => option.value === priority) ?? null}
                getLabel={(option) => option.label}
                getKey={(option) => option.value}
                onValueChange={(option) => {
                    if (option !== null) onPriorityChange(option.value)
                }}
                placeholder="Search priority"
                emptyMessage="No priorities found."
            />

        </Field>
    )
}