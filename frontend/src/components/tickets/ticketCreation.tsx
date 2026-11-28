import { useState, type SubmitEvent } from "react"
import { Plus, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
    Combobox,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
} from "@/components/ui/combobox"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { CreateTicketData } from "@/services/ticketService"
import { isStaffAssignee, type Client, type User } from "@/types/user"
import { ClientFormDialog } from "./ClientFormDialog"

interface TicketCreationProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    users: User[]
    clients: Client[]
    isLoadingUsers: boolean
    usersError: boolean
    onRetryUsers: () => void
    isCreating: boolean
    onCreate: (data: CreateTicketData) => Promise<void>
}

type AssigneeOption = User | { id: null; name: "Unassigned" }

const unassignedAssignee = { id: null, name: "Unassigned" } as const
const priorityItems = [
    { label: "Low", value: "low" },
    { label: "Medium", value: "medium" },
    { label: "High", value: "high" },
    { label: "Urgent", value: "urgent" },
] as const

export function TicketCreation({
    open,
    onOpenChange,
    users,
    clients,
    isLoadingUsers,
    usersError,
    onRetryUsers,
    isCreating,
    onCreate,
}: TicketCreationProps) {
    const [subject, setSubject] = useState("")
    const [description, setDescription] = useState("")
    const [location, setLocation] = useState("")
    const [requesterId, setRequesterId] = useState<number | null>(null)
    const [assigneeId, setAssigneeId] = useState<number | null>(null)
    const [priority, setPriority] = useState<CreateTicketData["priority"]>("medium")
    const [requesterError, setRequesterError] = useState(false)
    const [clientDialogOpen, setClientDialogOpen] = useState(false)
    const requester = clients.find((client) => client.id === requesterId) ?? null
    const staff = users.filter(isStaffAssignee)
    const assigneeOptions: AssigneeOption[] = [unassignedAssignee, ...staff]
    const assignee = assigneeId === null
        ? unassignedAssignee
        : staff.find((user) => user.id === assigneeId) ?? unassignedAssignee

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()
        if (requesterId === null) {
            setRequesterError(true)
            return
        }

        setRequesterError(false)
        try {
            await onCreate({
                subject: subject.trim(),
                description: description.trim() || undefined,
                location: location.trim() || undefined,
                priority,
                requesterId,
                assigneeId,
            })
            setSubject("")
            setDescription("")
            setLocation("")
            setRequesterId(null)
            setAssigneeId(null)
            setPriority("medium")
            onOpenChange(false)
        } catch {
            // The container reports request errors through the app toast.
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogTrigger render={<Button type="button" variant="outline"><Plus />New ticket</Button>} />
            <DialogContent className="sm:max-w-lg">
                <form className="space-y-5" onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>Create ticket</DialogTitle>
                        <DialogDescription>Choose or create the client, add the project location, an optional assignee and the priority.</DialogDescription>
                    </DialogHeader>
                    <FieldGroup>
                        <Field>
                            <FieldLabel htmlFor="ticket-subject">Subject</FieldLabel>
                            <Input id="ticket-subject" autoFocus required maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="ticket-description">Description</FieldLabel>
                            <Textarea id="ticket-description" maxLength={5000} value={description} onChange={(event) => setDescription(event.target.value)} />
                        </Field>
                        <Field>
                            <div className="flex items-center justify-between gap-2">
                                <FieldLabel htmlFor="ticket-requester">Client</FieldLabel>
                                <Button type="button" variant="ghost" size="sm" onClick={() => setClientDialogOpen(true)}>
                                    <UserPlus />
                                    New client
                                </Button>
                            </div>
                            <Combobox<Client>
                                items={clients}
                                value={requester}
                                onValueChange={(client) => {
                                    setRequesterId(client?.id ?? null)
                                    setRequesterError(false)
                                }}
                                itemToStringLabel={(client) => client.name}
                                itemToStringValue={(client) => String(client.id)}
                            >
                                <ComboboxInput id="ticket-requester" className="w-full" placeholder={isLoadingUsers ? "Loading clients..." : "Search clients"} disabled={isLoadingUsers || usersError} aria-invalid={requesterError} />
                                <ComboboxContent>
                                    <ComboboxEmpty>{isLoadingUsers ? "Loading clients..." : "No clients found."}</ComboboxEmpty>
                                    <ComboboxList>
                                        {clients.map((client) => <ComboboxItem key={client.id} value={client}>{client.name}</ComboboxItem>)}
                                    </ComboboxList>
                                </ComboboxContent>
                            </Combobox>
                            {requesterError && <p className="text-sm text-destructive">Choose or create a client.</p>}
                            {usersError && (
                                <div role="alert" className="flex items-center justify-between gap-3 text-sm text-destructive">
                                    <span>Could not load clients and staff.</span>
                                    <Button type="button" variant="outline" size="sm" onClick={onRetryUsers}>Retry</Button>
                                </div>
                            )}
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="ticket-location">Project location</FieldLabel>
                            <Input id="ticket-location" maxLength={500} placeholder="Site address" value={location} onChange={(event) => setLocation(event.target.value)} />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="ticket-assignee">Assignee</FieldLabel>
                            <Combobox<AssigneeOption>
                                items={assigneeOptions}
                                value={assignee}
                                onValueChange={(option) => setAssigneeId(option?.id ?? null)}
                                itemToStringLabel={(option) => option.name}
                                itemToStringValue={(option) => option.id === null ? "unassigned" : String(option.id)}
                            >
                                <ComboboxInput id="ticket-assignee" className="w-full" placeholder={isLoadingUsers ? "Loading staff..." : "Search staff or leave unassigned"} disabled={isLoadingUsers || usersError} showClear />
                                <ComboboxContent>
                                    <ComboboxEmpty>{isLoadingUsers ? "Loading staff..." : "No staff found."}</ComboboxEmpty>
                                    <ComboboxList>
                                        <ComboboxItem value={unassignedAssignee}>Unassigned</ComboboxItem>
                                        {staff.map((user) => <ComboboxItem key={user.id} value={user}>{user.name}</ComboboxItem>)}
                                    </ComboboxList>
                                </ComboboxContent>
                            </Combobox>
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="ticket-priority">Priority</FieldLabel>
                            <Select
                                items={priorityItems}
                                value={priority}
                                onValueChange={(value) => {
                                    if (priorityItems.some((item) => item.value === value)) {
                                        setPriority(value as CreateTicketData["priority"])
                                    }
                                }}
                            >
                                <SelectTrigger id="ticket-priority" className="w-full"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        {priorityItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </Field>
                    </FieldGroup>
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={isCreating} onClick={() => onOpenChange(false)}>Cancel</Button>
                        <Button type="submit" disabled={isCreating || isLoadingUsers || usersError}>
                            {isCreating ? "Creating..." : "Create ticket"}
                        </Button>
                    </DialogFooter>
                </form>
                <ClientFormDialog
                    open={clientDialogOpen}
                    onOpenChange={setClientDialogOpen}
                    onSaved={(client) => {
                        setRequesterId(client.id)
                        setRequesterError(false)
                    }}
                />
            </DialogContent>
        </Dialog>
    )
}
