"use client"
import { createColumnHelper } from "@tanstack/react-table"
import { ArrowUpDown } from "lucide-react"
import { formatRelativeTime } from '@/helpers/formatRelativeTime'
import { MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { TicketStatusBadge } from "../../TicketStatusBadge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"


import { type DataTableFeatures } from "./data-table-features"
import type { Ticket } from '@/types/ticket'

type TicketTableRow = Pick<Ticket, 'id' | 'subject' | 'status' | 'priority' | 'isProject'> & {
  requester?: { name: string } | null
  assignee?: { name: string } | null
  createdAt: Date | string
  updatedAt?: Date | string
}

// This type is used to define the shape of our data.
// You can use a Zod schema here if you want.
export type Payment = {
  id: string
  amount: number
  status: "pending" | "processing" | "success" | "failed"
  email: string
}

// Use `accessor` for data columns and `display` for columns without one.
const columnHelper = createColumnHelper<DataTableFeatures, TicketTableRow>()

//CheckBox column for selecting rows
export const columns = columnHelper.columns([

  columnHelper.display({
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={
          table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  }),


//list of columns for the ticket table
  columnHelper.accessor("id", {
    header: ({ column }) => {
      if (!column.getCanSort()) return "ID"
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          ID
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      )
    },
  }),
  columnHelper.accessor("subject", {
    header: ({ column }) => {
      if (!column.getCanSort()) return "Subject"
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Subject
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      )
    },
    cell: ({ row }) => row.original.isProject ? (
      <span className="flex items-center gap-2">
        <Badge variant="outline">Project</Badge>
        {row.original.subject}
      </span>
    ) : row.original.subject,
  }),
  columnHelper.accessor("status", {
    header: "Status",
    cell: ({ row }) => <TicketStatusBadge status={row.original.status} />,
  }),
  columnHelper.accessor("priority", {
    header: ({ column }) => {
      if (!column.getCanSort()) return "Priority"
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Priority
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      )
    },
  }),
  columnHelper.accessor("requester", {
    header: ({ column }) => {
      if (!column.getCanSort()) return "Client"
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Client
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      )
    },
    cell: ({ row }) => row.original.requester?.name ?? "—",
  }),
  columnHelper.accessor("assignee", {
    header: ({ column }) => {
      if (!column.getCanSort()) return "Assignee"
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Assignee
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      )
    },
    cell: ({ row }) => row.original.assignee?.name ?? "—",
  }),
  columnHelper.accessor("createdAt", {
    header: ({ column }) => {
      if (!column.getCanSort()) return "Created"
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Created
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      )
    },
    cell: ({ row }) => {
      const formatted = formatRelativeTime(row.getValue("createdAt"))

      return <div>{formatted}</div>
    },
  }),
  columnHelper.accessor("updatedAt", {
    header: ({ column }) => {
      if (!column.getCanSort()) return "Updated"
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Updated
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      )
    },
    cell: ({ row }) => {
      const formatted = formatRelativeTime(row.getValue("updatedAt"))

      return <div>{formatted}</div>
    },
  }),


  //Actions column for each ticket
  columnHelper.display({
    id: "actions",
    cell: ({ row }) => {
      const ticket = row.original

      return (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" className="h-8 w-8 p-0" />}
          >
            <span className="sr-only">Open menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => navigator.clipboard.writeText(String(ticket.id))}
              >
                Copy ticket ID
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem>View customer</DropdownMenuItem>
              <DropdownMenuItem>View payment details</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  }),
])