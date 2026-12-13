import { useState } from "react"
import { Link } from "react-router-dom"
import { ListTree } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import type { Ticket } from "@/types/ticket"
import { SidebarCombobox } from "./SidebarCombobox"
import { LinkedTasksDrawer } from "./LinkedTasksDrawer"

type ProjectOption = Pick<Ticket, "id" | "subject">

interface TicketProjectFieldsProps {
    ticket: Ticket
    tickets: Ticket[]
    isProject: boolean
    parentId: number | null
    onProjectChange: (isProject: boolean) => void
    onParentChange: (parentId: number | null) => void
}

const projectLabel = (project: ProjectOption) => `#${project.id} ${project.subject}`

export function TicketProjectFields({
    ticket,
    tickets,
    isProject,
    parentId,
    onProjectChange,
    onParentChange,
}: TicketProjectFieldsProps) {
    const [tasksOpen, setTasksOpen] = useState(false)
    const taskCount = ticket._count?.tasks ?? 0
    // The rules apply to the saved state; the server enforces them too.
    const lockedReason = ticket.parentId != null
        ? "Unlink this ticket from its parent project first."
        : ticket.isProject && taskCount > 0
            ? `Unlink its ${taskCount} linked task(s) first.`
            : null
    const projects: ProjectOption[] = tickets.filter((item) => item.isProject && item.id !== ticket.id)
    const parent = projects.find((project) => project.id === parentId)
        ?? (ticket.parent && ticket.parent.id === parentId ? ticket.parent : null)

    return (
        <>
            <Field orientation="horizontal">
                <Checkbox
                    id="sidebar-project"
                    checked={isProject}
                    disabled={lockedReason !== null}
                    onCheckedChange={(checked) => onProjectChange(checked === true)}
                />
                <FieldLabel htmlFor="sidebar-project">Project ticket</FieldLabel>
            </Field>
            {lockedReason && <FieldDescription>{lockedReason}</FieldDescription>}

            {isProject ? (
                <>
                    <Button type="button" variant="outline" size="sm" onClick={() => setTasksOpen(true)}>
                        <ListTree />
                        Linked tasks ({taskCount})
                    </Button>
                    <LinkedTasksDrawer projectId={ticket.id} open={tasksOpen} onOpenChange={setTasksOpen} />
                </>
            ) : (
                <>
                    <SidebarCombobox<ProjectOption>
                        id="sidebar-parent"
                        label="Parent project"
                        items={projects}
                        value={parent}
                        onValueChange={(project) => onParentChange(project?.id ?? null)}
                        getLabel={projectLabel}
                        getKey={(project) => String(project.id)}
                        filter={(project, query) => projectLabel(project).toLowerCase().includes(query.trim().toLowerCase())}
                        placeholder="Search project by ID or subject"
                        emptyMessage="No project tickets found."
                        showClear
                    />
                    {parent && (
                        <Button
                            render={<Link to={`/tickets/${parent.id}`} />}
                            nativeButton={false}
                            variant="link"
                            size="sm"
                            className="h-auto justify-start px-0"
                        >
                            Open project #{parent.id}
                        </Button>
                    )}
                </>
            )}
        </>
    )
}
