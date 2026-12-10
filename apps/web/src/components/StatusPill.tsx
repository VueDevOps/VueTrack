import { statusLabel, statusTone } from "../lib/status";

type Props = {
  status: string | null | undefined;
};

export function StatusPill({ status }: Props) {
  const tone = statusTone(status);
  return (
    <span className={`status-pill tone-${tone}`}>{statusLabel(status)}</span>
  );
}
