import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./components/RequireAuth";
import { ToastHost, useToasts } from "./components/ToastHost";
import { api } from "./lib/api";
import { authClient } from "./lib/auth-client";
import { startLiveNotifications } from "./lib/live";
import { Dashboard } from "./pages/Dashboard";
import { Lab } from "./pages/Lab";
import { Landing } from "./pages/Landing";
import { Notifications } from "./pages/Notifications";
import { ParcelDetail } from "./pages/ParcelDetail";
import { Settings } from "./pages/Settings";
import { SignIn } from "./pages/SignIn";

function AppRoutes() {
  const { data: session } = authClient.useSession();
  const [unreadCount, setUnreadCount] = useState(0);
  const { toasts, pushToast, dismissToast } = useToasts();

  const refreshUnread = useCallback(async () => {
    if (!session) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await api.listNotifications();
      setUnreadCount(data.unreadCount);
    } catch {
      // ignore while signed out / booting
    }
  }, [session]);

  useEffect(() => {
    void refreshUnread();
    if (!session) return;
    const id = window.setInterval(() => void refreshUnread(), 60_000);
    return () => window.clearInterval(id);
  }, [session, refreshUnread]);

  useEffect(() => {
    if (!session) return;
    return startLiveNotifications({
      onNotification: (notification) => {
        pushToast({
          id: notification.id,
          title: notification.title,
          body: notification.body,
        });
        void refreshUnread();
      },
    });
  }, [session, pushToast, refreshUnread]);

  return (
    <>
      <Routes>
        <Route element={<Layout unreadCount={unreadCount} />}>
          <Route
            path="/"
            element={session ? <Navigate to="/dashboard" replace /> : <Landing />}
          />
          <Route path="/sign-in" element={<SignIn />} />
          <Route element={<RequireAuth />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/parcels/:id" element={<ParcelDetail />} />
            <Route
              path="/notifications"
              element={<Notifications onChanged={() => void refreshUnread()} />}
            />
            <Route path="/settings" element={<Settings />} />
            <Route path="/lab" element={<Lab />} />
          </Route>
        </Route>
      </Routes>
      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
