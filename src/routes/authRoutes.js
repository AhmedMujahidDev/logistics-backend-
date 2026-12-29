import express from "express";
import { z } from "zod";
import validate from "../middleware/validate.js";
import { protect } from "../middleware/authMiddleware.js";
import { register, login, me } from "../controllers/authController.js";

const router = express.Router();

router.post(
  "/register",
  validate(
    z.object({
      name: z.string().trim().min(1),
      email: z.string().trim().email(),
      password: z.string().min(6),
      phone: z.string().trim().min(1)
    })
  ),
  register
);

router.post(
  "/login",
  validate(
    z.object({
      email: z.string().trim().email(),
      password: z.string().min(1)
    }).strict()
  ),
  login
);

router.get("/me", protect, me);

export default router;
