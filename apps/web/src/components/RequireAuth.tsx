import { Navigate, Outlet } from "react-router-dom";
import { authClient } from "../lib/auth-client";

export function RequireAuth() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <section className="panel">
        <p className="muted">Checking session…</p>
      </section>
    );
  }

  if (!session) {
    return <Navigate to="/sign-in" replace />;
  }

  return <Outlet />;
}
