import { createClient } from "@libsql/client";

function isPickupReady(status: string | null): boolean {
  const key = (status ?? "UNKNOWN").trim().toUpperCase().replace(/\s+/g, "_");
  if (key.includes("DELIVER") && !key.includes("OUT_FOR")) return false;
  return (
    key.includes("AT_PICKUP") ||
    key.includes("READY_FOR_PICKUP") ||
    key.includes("AWAITING_PICKUP") ||
    (key.includes("PICKUP") && !key.includes("PICKED_UP"))
  );
}

async function main() {
  const c = createClient({ url: "file:./data/app.db" });
  const rows = await c.execute(
    "select id, tracking_number, last_status, pickup_code from parcels where pickup_code is not null and trim(pickup_code) != ''",
  );

  console.log(`Parcels with pickup codes: ${rows.rows.length}`);
  for (const row of rows.rows) {
    const status = String(row.last_status ?? "");
    const ready = isPickupReady(status);
    console.log(
      `${ready ? "KEEP" : "CLEAR"} ${row.tracking_number} status=${status} code=${row.pickup_code}`,
    );
    if (!ready) {
      await c.execute({
        sql: "update parcels set pickup_code = null, updated_at = ? where id = ?",
        args: [Date.now(), String(row.id)],
      });
    }
  }

  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
