import crypto from "node:crypto";
import Shipment from "../models/Shipment.js";

const generateTrackingId = async () => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const trackingId = `TRK-${crypto.randomInt(100000, 1000000)}`;
    const exists = await Shipment.exists({ trackingId });
    if (!exists) return trackingId;
  }
  throw new Error("Unable to generate a unique tracking ID");
};

export default generateTrackingId;
