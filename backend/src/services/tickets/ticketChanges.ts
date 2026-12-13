type Person = { id: number; name: string } | null
type TicketRef = { id: number; subject: string } | null

export type TicketSnapshot = {
  subject: string
  status: string
  priority: string
  location: string | null
  requester: Person
  assignee: Person
  isProject: boolean
  parent: TicketRef
}

export type TicketChangeEntry = { field: string; oldValue: string | null; newValue: string | null }

// People are compared by id but stored by name, so history stays readable after renames.
export function diffTicketSnapshots(before: TicketSnapshot, after: TicketSnapshot): TicketChangeEntry[] {
  const changes: TicketChangeEntry[] = []
  const text = (field: string, oldValue: string | null, newValue: string | null) => {
    if (oldValue !== newValue) changes.push({ field, oldValue, newValue })
  }
  const person = (field: string, oldValue: Person, newValue: Person) => {
    if ((oldValue?.id ?? null) !== (newValue?.id ?? null)) {
      changes.push({ field, oldValue: oldValue?.name ?? null, newValue: newValue?.name ?? null })
    }
  }

  text('subject', before.subject, after.subject)
  text('status', before.status, after.status)
  text('priority', before.priority, after.priority)
  person('requester', before.requester, after.requester)
  person('assignee', before.assignee, after.assignee)
  text('location', before.location, after.location)
  text('isProject', before.isProject ? 'Yes' : 'No', after.isProject ? 'Yes' : 'No')
  if ((before.parent?.id ?? null) !== (after.parent?.id ?? null)) {
    const ref = (ticket: TicketRef) => ticket ? `#${ticket.id} ${ticket.subject}` : null
    changes.push({ field: 'parent', oldValue: ref(before.parent), newValue: ref(after.parent) })
  }
  return changes
}
