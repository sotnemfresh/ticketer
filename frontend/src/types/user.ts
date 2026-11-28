export type UserRole = 'admin' | 'agent' | 'viewer' | 'customer'

export interface User {
  id: number;
  name: string;
  email: string | null;
  role: UserRole;
  jobTitle?: string;
}

// A client is a contact record (role customer); clients cannot log in.
export interface Client {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export function isStaffAssignee(user: Pick<User, 'role'>) {
  const role = user.role.toLowerCase()
  return role === 'admin' || role === 'agent'
}