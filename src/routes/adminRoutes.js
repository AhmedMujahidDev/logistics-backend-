import express from "express";
import { z } from "zod";
import validate from "../middleware/validate.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import {
  getStats,
  getShipments,
  updateShipmentStatus,
  deleteShipment,
  createRider,
  getRiders,
  assignRider,
  updateCod,
  requestDeliveryOtp,
  confirmDeliveryOtp
} from "../controllers/adminController.js";

const router = express.Router();
router.use(protect, authorize("admin"));

router.get("/stats", getStats);
router.get("/shipments", getShipments);

router.patch(
  "/shipments/:id/status",
  validate(
    z.object({
      status: z.enum(["Pending", "Picked Up", "In Transit", "Out for Delivery", "Delivered", "Cancelled"]),
      note: z.string().optional(),
      otp: z.string().regex(/^\d{6}$/).optional()
    }).strict()
  ),
  updateShipmentStatus
);

router.patch(
  "/shipments/:id/assign-rider",
  validate(z.object({ riderId: z.string().regex(/^[a-f\d]{24}$/i) }).strict()),
  assignRider
);

router.patch(
  "/shipments/:id/cod",
  validate(
    z.object({
      amount: z.number().nonnegative().optional(),
      collected: z.boolean().optional(),
      settled: z.boolean().optional()
    }).strict()
  ),
  updateCod
);

router.post("/shipments/:id/delivery-otp", requestDeliveryOtp);
router.post(
  "/shipments/:id/delivery-otp/confirm",
  validate(z.object({ otp: z.string().regex(/^\d{6}$/) }).strict()),
  confirmDeliveryOtp
);

router.post(
  "/riders",
  validate(z.object({
    name: z.string().trim().min(1),
    phone: z.string().trim().min(1),
    active: z.boolean().optional()
  }).strict()),
  createRider
);

router.get("/riders", getRiders);
router.delete("/shipments/:id", deleteShipment);

export default router;
