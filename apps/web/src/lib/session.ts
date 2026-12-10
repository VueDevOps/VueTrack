export type SessionUser = {
  id: string;
  email: string;
  name: string;
};

export function getSessionUser(session: unknown): SessionUser | null {
  if (!session || typeof session !== "object") return null;
  if (!("user" in session)) return null;
  const user = (session as { user?: unknown }).user;
  if (!user || typeof user !== "object") return null;
  const record = user as Partial<SessionUser>;
  if (!record.id || !record.email) return null;
  return {
    id: record.id,
    email: record.email,
    name: record.name ?? record.email,
  };
}
