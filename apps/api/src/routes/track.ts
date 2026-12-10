import { Hono } from "hono";
import { fetchParcelTracking, HelthjemApiError } from "../helthjem/client.js";
import { normalizeParcel } from "../helthjem/normalize.js";

const track = new Hono();

track.get("/:trackingNumber", async (c) => {
  const trackingNumber = c.req.param("trackingNumber")?.trim();

  if (!trackingNumber) {
    return c.json({ error: "trackingNumber is required" }, 400);
  }

  const raw = c.req.query("raw") === "true";

  try {
    const parcel = await fetchParcelTracking(trackingNumber);

    if (parcel == null) {
      return c.json(
        {
          error: "not_found",
          message: "No shipment found for this tracking number",
          trackingNumber,
        },
        404,
      );
    }

    if (raw) {
      return c.json(parcel);
    }

    return c.json(normalizeParcel(parcel));
  } catch (err) {
    if (err instanceof HelthjemApiError) {
      return c.json(
        { error: "upstream_error", message: err.message },
        502,
      );
    }

    console.error("Unexpected tracking error:", err);
    return c.json({ error: "internal_error", message: "Unexpected error" }, 500);
  }
});

export default track;
