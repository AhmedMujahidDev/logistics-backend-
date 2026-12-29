import mongoose from "mongoose";

const personSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true }
  },
  { _id: false }
);

const shipmentSchema = new mongoose.Schema(
  {
    trackingId: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sender: { type: personSchema, required: true },
    receiver: { type: personSchema, required: true },
    packageDetails: {
      category: { type: String, required: true, trim: true },
      weightKg: { type: Number, required: true, min: 0.001 },
      deliveryType: { type: String, enum: ["Standard", "Express"], required: true }
    },
    price: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["Pending", "Picked Up", "In Transit", "Out for Delivery", "Delivered", "Cancelled"],
      default: "Pending",
      index: true
    },
    history: [
      {
        status: { type: String, required: true },
        note: { type: String, default: "" },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    cod: {
      amount: { type: Number, default: 0, min: 0 },
      collected: { type: Boolean, default: false },
      settled: { type: Boolean, default: false }
    },
    rider: { type: mongoose.Schema.Types.ObjectId, ref: "Rider", default: null },
    deliveryOtp: {
      hash: { type: String, default: null, select: false },
      expiresAt: { type: Date, default: null, select: false },
      attempts: { type: Number, default: 0, select: false }
    }
  },
  { timestamps: true }
);

shipmentSchema.index({ "sender.name": "text", "receiver.name": "text", "receiver.city": "text", trackingId: "text" });

export default mongoose.model("Shipment", shipmentSchema);
