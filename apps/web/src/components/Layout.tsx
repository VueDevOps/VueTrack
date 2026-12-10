import { Link, NavLink, Outlet } from "react-router-dom";
import { authClient } from "../lib/auth-client";
import { Brand } from "./Brand";

type Props = {
  unreadCount?: number;
};

export function Layout({ unreadCount = 0 }: Props) {
  const { data: session } = authClient.useSession();

  return (
    <div className="app-shell">
      <header className="topnav">
        <Link to={session ? "/dashboard" : "/"} className="brand-link" aria-label="VueTrack">
          <Brand />
        </Link>
        <nav className="nav-links">
          {session ? (
            <>
              <NavLink to="/dashboard">Parcels</NavLink>
              <NavLink to="/notifications">
                Alerts
                {unreadCount > 0 ? <span className="badge">{unreadCount}</span> : null}
              </NavLink>
              <NavLink to="/settings">Settings</NavLink>
              <NavLink to="/lab">Lab</NavLink>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  void authClient.signOut({});
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <NavLink to="/sign-in">Sign in</NavLink>
          )}
        </nav>
      </header>
      <Outlet />
    </div>
  );
}
