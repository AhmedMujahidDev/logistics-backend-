import express from "express";
import { z } from "zod";
import validate from "../middleware/validate.js";
import { protect } from "../middleware/authMiddleware.js";
import { createShipment, trackShipment, getMyShipments, cancelShipment } from
  "../controllers/shipmentController.js";

const router = express.Router();

const personSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().min(1),
  city: z.string().trim().min(1),
  address: z.string().trim().min(1)
});

router.get("/track/:trackingId", trackShipment);

router.post(
  "/",
  protect,
  validate(
    z.object({
      sender: personSchema,
      receiver: personSchema,
      packageDetails: z.object({
        category: z.string().trim().min(1),
        weightKg: z.number().positive(),
        deliveryType: z.enum(["Standard", "Express"])
      }),
      cod: z.object({
        amount: z.number().nonnegative()
      }).partial().optional()
    }).strict()
  ),
  createShipment
);

router.get(
  "/my-shipments",
  protect,
  validate(
    z.object({
      status: z.enum(["Pending", "Picked Up", "In Transit", "Out for Delivery", "Delivered", "Cancelled"]).optional()
    }),
    "query"
  ),
  getMyShipments
);

router.patch("/:id/cancel", protect, cancelShipment);

export default router;
