import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ticketStatusLabels } from "@/helpers/ticketStatusLabels"
import { useTicketHistory } from "@/services/ticketService"
import type { TicketHistoryEntry, TicketStatus } from "@/types/ticket"

const fieldLabels: Record<string, string> = {
    created: "Ticket created",
    subject: "Subject",
    status: "Status",
    priority: "Priority",
    requester: "Client",
    assignee: "Assignee",
    location: "Project location",
    isProject: "Project ticket",
    parent: "Parent project",
}

function formatValue(field: string, value: string | null) {
    if (value === null) return "—"
    if (field === "status") {
        return ticketStatusLabels[value.toLowerCase().replaceAll("_", "-") as TicketStatus] ?? value
    }
    if (field === "priority") return value.charAt(0) + value.slice(1).toLowerCase()
    return value
}

interface TicketHistoryDialogProps {
    ticketId: number
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function TicketHistoryDialog({ ticketId, open, onOpenChange }: TicketHistoryDialogProps) {
    const history = useTicketHistory(String(ticketId), open)

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Ticket history</DialogTitle>
                    <DialogDescription>Who changed which field, when, and the old and new value.</DialogDescription>
                </DialogHeader>
                {history.isPending ? (
                    <Skeleton className="h-32 w-full" />
                ) : history.isError ? (
                    <p role="alert" className="text-sm text-destructive">Could not load the ticket history.</p>
                ) : (
                    <div className="max-h-[60vh] overflow-y-auto rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>When</TableHead>
                                    <TableHead>Who</TableHead>
                                    <TableHead>Field</TableHead>
                                    <TableHead>Old value</TableHead>
                                    <TableHead>New value</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {history.data.map((entry: TicketHistoryEntry) => (
                                    <TableRow key={entry.id}>
                                        <TableCell>
                                            <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
                                        </TableCell>
                                        <TableCell>{entry.user.name}</TableCell>
                                        <TableCell>{fieldLabels[entry.field] ?? entry.field}</TableCell>
                                        <TableCell className="whitespace-normal">{formatValue(entry.field, entry.oldValue)}</TableCell>
                                        <TableCell className="whitespace-normal">{formatValue(entry.field, entry.newValue)}</TableCell>
                                    </TableRow>
                                ))}
                                {history.data.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-16 text-center">No changes recorded yet.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )
}
