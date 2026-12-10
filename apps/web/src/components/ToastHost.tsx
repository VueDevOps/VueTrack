import { useEffect, useState } from "react";

export type ToastItem = {
  id: string;
  title: string;
  body: string;
};

type Props = {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
};

export function ToastHost({ toasts, onDismiss }: Props) {
  return (
    <div className="toast-host" aria-live="polite">
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const id = window.setTimeout(() => onDismiss(toast.id), 8000);
    return () => window.clearTimeout(id);
  }, [toast.id, onDismiss]);

  return (
    <div className="toast-card">
      <strong>{toast.title}</strong>
      <p>{toast.body}</p>
      <button type="button" className="btn btn-secondary" onClick={() => onDismiss(toast.id)}>
        Dismiss
      </button>
    </div>
  );
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  function pushToast(toast: ToastItem) {
    setToasts((prev) => [toast, ...prev].slice(0, 4));
  }

  function dismissToast(id: string) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }

  return { toasts, pushToast, dismissToast };
}
