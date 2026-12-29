import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import Shipment from "../models/Shipment.js";
import Rider from "../models/Rider.js";
import escapeRegex from "../utils/escapeRegex.js";
import { canChangeStatus } from "../utils/statusRules.js";
import asyncHandler from "../utils/asyncHandler.js";

const getStats = asyncHandler(async (req, res) => {
  const stats = await Shipment.aggregate([
    {
      $facet: {
        totals: [{ $count: "total" }],
        pending: [{ $match: { status: "Pending" } }, { $count: "count" }],
        inTransit: [{ $match: { status: "In Transit" } }, { $count: "count" }],
        delivered: [{ $match: { status: "Delivered" } }, { $count: "count" }],
        revenue: [{ $match: { status: "Delivered" } }, { $group: { _id: null, amount: { $sum: "$price" } } }]
      }
    }
  ]);

  const result = stats[0];
  res.json({
    success: true,
    stats: {
      total: result.totals[0]?.total || 0,
      pending: result.pending[0]?.count || 0,
      inTransit: result.inTransit[0]?.count || 0,
      delivered: result.delivered[0]?.count || 0,
      revenue: result.revenue[0]?.amount || 0
    }
  });
});

const getShipments = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const filter = {};

  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const safeSearch = escapeRegex(req.query.search);
    const regex = new RegExp(safeSearch, "i");
    filter.$or = [
      { trackingId: regex },
      { "sender.name": regex },
      { "receiver.name": regex },
      { "receiver.city": regex }
    ];
  }

  const [shipments, total] = await Promise.all([
    Shipment.find(filter)
      .populate("user", "name email phone")
      .populate("rider", "name phone")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Shipment.countDocuments(filter)
  ]);

  res.json({
    success: true,
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    shipments
  });
});

const updateShipmentStatus = asyncHandler(async (req, res) => {
  const shipment = await Shipment.findById(req.params.id);
  if (!shipment) {
    const error = new Error("Shipment not found");
    error.statusCode = 404;
    throw error;
  }

  const { status, note, otp } = req.body;
  if (!canChangeStatus(shipment.status, status)) {
    const error = new Error(`Invalid status change: ${shipment.status} -> ${status}`);
    error.statusCode = 400;
    throw error;
  }

  if (status === "Delivered") {
    if (!otp) {
      const error = new Error("A valid delivery OTP is required");
      error.statusCode = 400;
      throw error;
    }

    const selected = await Shipment.findById(shipment._id).select(
      "+deliveryOtp.hash +deliveryOtp.expiresAt +deliveryOtp.attempts"
    );
    const otpData = selected.deliveryOtp;
    const maxAttempts = Number(process.env.OTP_MAX_ATTEMPTS || 5);
    if (!otpData.hash || !otpData.expiresAt || otpData.expiresAt <= new Date()) {
      const error = new Error("Delivery OTP is missing or expired");
      error.statusCode = 400;
      throw error;
    }
    if (otpData.attempts >= maxAttempts) {
      const error = new Error("Too many OTP attempts");
      error.statusCode = 429;
      throw error;
    }
    if (!(await bcrypt.compare(String(otp), otpData.hash))) {
      selected.deliveryOtp.attempts += 1;
      await selected.save();
      const error = new Error("Invalid delivery OTP");
      error.statusCode = 400;
      throw error;
    }
  }

  shipment.status = status;
  shipment.history.push({
    status,
    note: note || `Status changed to ${status}`,
    timestamp: new Date()
  });
  if (status === "Delivered") {
    shipment.deliveryOtp = { hash: null, expiresAt: null, attempts: 0 };
  }
  await shipment.save();
  res.json({ success: true, shipment });
});

const deleteShipment = asyncHandler(async (req, res) => {
  const shipment = await Shipment.findByIdAndDelete(req.params.id);
  if (!shipment) {
    const error = new Error("Shipment not found");
    error.statusCode = 404;
    throw error;
  }
  res.json({ success: true, message: "Shipment deleted" });
});

const createRider = asyncHandler(async (req, res) => {
  const rider = await Rider.create(req.body);
  res.status(201).json({ success: true, rider });
});

const getRiders = asyncHandler(async (req, res) => {
  const riders = await Rider.find().sort({ createdAt: -1 });
  res.json({ success: true, riders });
});

const assignRider = asyncHandler(async (req, res) => {
  const [shipment, rider] = await Promise.all([
    Shipment.findById(req.params.id),
    Rider.findById(req.body.riderId)
  ]);
  if (!shipment) {
    const error = new Error("Shipment not found");
    error.statusCode = 404;
    throw error;
  }
  if (!rider || !rider.active) {
    const error = new Error("Rider not found or inactive");
    error.statusCode = 404;
    throw error;
  }
  shipment.rider = rider._id;
  await shipment.save();
  res.json({ success: true, shipment });
});

const updateCod = asyncHandler(async (req, res) => {
  const shipment = await Shipment.findById(req.params.id);
  if (!shipment) {
    const error = new Error("Shipment not found");
    error.statusCode = 404;
    throw error;
  }
  if (typeof req.body.amount === "number") shipment.cod.amount = req.body.amount;
  if (typeof req.body.collected === "boolean") shipment.cod.collected = req.body.collected;
  if (typeof req.body.settled === "boolean") shipment.cod.settled = req.body.settled;
  await shipment.save();
  res.json({ success: true, shipment });
});

const requestDeliveryOtp = asyncHandler(async (req, res) => {
  const shipment = await Shipment.findById(req.params.id);
  if (!shipment) {
    const error = new Error("Shipment not found");
    error.statusCode = 404;
    throw error;
  }
  if (shipment.status !== "Out for Delivery") {
    const error = new Error("OTP can only be requested for Out for Delivery shipments");
    error.statusCode = 400;
    throw error;
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const expiresMinutes = Number(process.env.OTP_EXPIRES_MINUTES || 10);
  shipment.deliveryOtp = {
    hash: await bcrypt.hash(otp, 10),
    expiresAt: new Date(Date.now() + expiresMinutes * 60 * 1000),
    attempts: 0
  };
  await shipment.save();

  res.json({
    success: true,
    message: process.env.NODE_ENV === "development"
      ? "Delivery OTP generated"
      : "Delivery OTP sent to the customer",
    ...(process.env.NODE_ENV === "development" ? { otp } : {})
  });
});

const confirmDeliveryOtp = asyncHandler(async (req, res) => {
  const shipment = await Shipment.findById(req.params.id).select(
    "+deliveryOtp.hash +deliveryOtp.expiresAt +deliveryOtp.attempts"
  );
  if (!shipment) {
    const error = new Error("Shipment not found");
    error.statusCode = 404;
    throw error;
  }
  if (shipment.status !== "Out for Delivery") {
    const error = new Error("Shipment is not awaiting delivery confirmation");
    error.statusCode = 400;
    throw error;
  }

  const otpData = shipment.deliveryOtp;
  const maxAttempts = Number(process.env.OTP_MAX_ATTEMPTS || 5);
  if (!otpData.hash || !otpData.expiresAt || otpData.expiresAt <= new Date()) {
    const error = new Error("Delivery OTP is missing or expired");
    error.statusCode = 400;
    throw error;
  }
  if (otpData.attempts >= maxAttempts) {
    const error = new Error("Too many OTP attempts");
    error.statusCode = 429;
    throw error;
  }
  if (!(await bcrypt.compare(String(req.body.otp), otpData.hash))) {
    shipment.deliveryOtp.attempts += 1;
    await shipment.save();
    const error = new Error("Invalid delivery OTP");
    error.statusCode = 400;
    throw error;
  }

  shipment.status = "Delivered";
  shipment.history.push({ status: "Delivered", note: "Delivered and confirmed by OTP", timestamp: new Date() });
  shipment.deliveryOtp = { hash: null, expiresAt: null, attempts: 0 };
  await shipment.save();
  res.json({ success: true, shipment });
});

export {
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
};
