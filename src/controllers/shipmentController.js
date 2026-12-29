import Shipment from "../models/Shipment.js";
import calculatePrice from "../utils/priceCalculator.js";
import generateTrackingId from "../utils/generateTrackingId.js";
import asyncHandler from "../utils/asyncHandler.js";

const publicProjection = {
  trackingId: 1,
  packageDetails: 1,
  price: 1,
  status: 1,
  history: 1,
  cod: 1,
  createdAt: 1,
  updatedAt: 1
};

const createShipment = asyncHandler(async (req, res) => {
  const { sender, receiver, packageDetails, cod } = req.body;
  const price = calculatePrice(packageDetails.deliveryType, packageDetails.weightKg);
  const trackingId = await generateTrackingId();

  const shipment = await Shipment.create({
    trackingId,
    user: req.user._id,
    sender,
    receiver,
    packageDetails,
    price,
    cod: {
      amount: cod?.amount ?? 0,
      collected: false,
      settled: false
    },
    status: "Pending",
    history: [{ status: "Pending", note: "Booking confirmed", timestamp: new Date() }]
  });

  res.status(201).json({ success: true, shipment });
});

const trackShipment = asyncHandler(async (req, res) => {
  const shipment = await Shipment.findOne({ trackingId: req.params.trackingId })
    .select(publicProjection)
    .lean();
  if (!shipment) {
    const error = new Error("Shipment not found");
    error.statusCode = 404;
    throw error;
  }
  res.json({ success: true, shipment });
});

const getMyShipments = asyncHandler(async (req, res) => {
  const query = { user: req.user._id };
  if (req.query.status) query.status = req.query.status;
  const shipments = await Shipment.find(query).sort({ createdAt: -1 });
  res.json({ success: true, count: shipments.length, shipments });
});

const cancelShipment = asyncHandler(async (req, res) => {
  const shipment = await Shipment.findOne({ _id: req.params.id, user: req.user._id });
  if (!shipment) {
    const error = new Error("Shipment not found");
    error.statusCode = 404;
    throw error;
  }
  if (shipment.status !== "Pending") {
    const error = new Error("Only Pending shipments can be cancelled");
    error.statusCode = 400;
    throw error;
  }

  shipment.status = "Cancelled";
  shipment.history.push({ status: "Cancelled", note: "Cancelled by customer", timestamp: new Date() });
  await shipment.save();
  res.json({ success: true, shipment });
});

export { createShipment, trackShipment, getMyShipments, cancelShipment };
