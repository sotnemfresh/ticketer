import { prisma } from "../lib/prisma.js";
import { verifyPassword } from "../lib/password.js";
import { isStaffRole } from "../lib/roles.js";

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: {
      email,
    },
  });

  if (!user || !user.passwordHash || !isStaffRole(user.role)) {
    return null;
  }

  const isValid = await verifyPassword(password, user.passwordHash);

  if (!isValid) {
    return null;
  }

  return user;
}