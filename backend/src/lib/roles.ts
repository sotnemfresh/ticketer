export const STAFF_ROLES = ['ADMIN', 'AGENT', 'VIEWER'] as const

// Clients (CUSTOMER) are contact records only and must never get a session.
export function isStaffRole(role: string): boolean {
  return (STAFF_ROLES as readonly string[]).includes(role)
}
