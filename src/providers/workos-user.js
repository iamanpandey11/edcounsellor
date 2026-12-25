export function normalizeWorkOSUser(user) {
  if (!user) return null;
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerified ?? false,
    name: name || user.email,
    image: user.profilePictureUrl || null,
    createdAt: user.createdAt || null,
    updatedAt: user.updatedAt || null,
  };
}
