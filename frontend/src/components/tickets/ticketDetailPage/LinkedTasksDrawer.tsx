import { Link, useNavigate } from "react-router-dom"
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
} from "@/components/ui/drawer"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TicketStatusBadge } from "@/components/tickets/TicketStatusBadge"
import { useTicketTasks } from "@/services/ticketService"
import type { TicketStatus } from "@/types/ticket"

interface LinkedTasksDrawerProps {
    projectId: number
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function LinkedTasksDrawer({ projectId, open, onOpenChange }: LinkedTasksDrawerProps) {
    const tasks = useTicketTasks(String(projectId), open)
    const navigate = useNavigate()

    function openTask(taskId: number) {
        onOpenChange(false)
        navigate(`/tickets/${taskId}`)
    }

    return (
        <Drawer open={open} onOpenChange={onOpenChange} swipeDirection="right">
            <DrawerContent className="data-[swipe-axis=x]:sm:[--drawer-content-width:36rem]">
                <DrawerHeader>
                    <DrawerTitle>Linked tasks</DrawerTitle>
                    <DrawerDescription>Tickets that belong to project #{projectId}. Link or unlink a task in that task's own sidebar.</DrawerDescription>
                </DrawerHeader>
                <div className="min-h-0 flex-1 overflow-y-auto p-4">
                    {tasks.isPending ? (
                        <Skeleton className="h-24 w-full" />
                    ) : tasks.isError ? (
                        <p role="alert" className="text-sm text-destructive">Could not load the linked tasks.</p>
                    ) : tasks.data.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No linked tasks yet.</p>
                    ) : (
                        <div className="overflow-hidden rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>ID</TableHead>
                                        <TableHead>Subject</TableHead>
                                        <TableHead>Assignee</TableHead>
                                        <TableHead>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {tasks.data.map((task) => (
                                        <TableRow key={task.id} className="cursor-pointer" onClick={() => openTask(task.id)}>
                                            <TableCell>{task.id}</TableCell>
                                            <TableCell className="whitespace-normal">
                                                <Link to={`/tickets/${task.id}`} onClick={(event) => { event.stopPropagation(); onOpenChange(false) }}>
                                                    {task.subject}
                                                </Link>
                                            </TableCell>
                                            <TableCell className="whitespace-normal">{task.assignee?.name ?? "—"}</TableCell>
                                            <TableCell><TicketStatusBadge status={task.status as TicketStatus} /></TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </div>
            </DrawerContent>
        </Drawer>
    )
}
