import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/User.js";
import Rider from "../models/Rider.js";
import Shipment from "../models/Shipment.js";

const upsertUser = async (data) => {
  let user = await User.findOne({ email: data.email }).select("+password");
  if (!user) {
    user = await User.create(data);
  } else {
    user.name = data.name;
    user.phone = data.phone;
    user.role = data.role;
    user.password = data.password;
    await user.save();
  }
  return user;
};

const seed = async () => {
  await connectDB();

  const admin = await upsertUser({
    name: "System Admin",
    email: "admin@logistics.demo",
    password: "Admin123!",
    phone: "+92-300-0000001",
    role: "admin"
  });
  const customer = await upsertUser({
    name: "Demo Customer",
    email: "customer@logistics.demo",
    password: "Customer123!",
    phone: "+92-300-0000002",
    role: "customer"
  });

  const rider = await Rider.findOneAndUpdate(
    { phone: "+92-300-0000003" },
    { name: "Demo Rider", phone: "+92-300-0000003", active: true },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const existing = await Shipment.findOne({ trackingId: "TRK-DEMO01" });
  if (!existing) {
    await Shipment.create({
      trackingId: "TRK-DEMO01",
      user: customer._id,
      sender: {
        name: "Demo Sender",
        phone: "+92-300-1111111",
        city: "Lahore",
        address: "12 Main Road, Lahore"
      },
      receiver: {
        name: "Demo Receiver",
        phone: "+92-300-2222222",
        city: "Karachi",
        address: "44 Beach Road, Karachi"
      },
      packageDetails: {
        category: "Documents",
        weightKg: 1.5,
        deliveryType: "Standard"
      },
      price: 320,
      status: "Out for Delivery",
      rider: rider._id,
      cod: { amount: 1500, collected: false, settled: false },
      history: [
        { status: "Pending", note: "Booking confirmed", timestamp: new Date() },
        { status: "Picked Up", note: "Collected from sender", timestamp: new Date() },
        { status: "In Transit", note: "Moving through hub", timestamp: new Date() },
        { status: "Out for Delivery", note: "Assigned to rider", timestamp: new Date() }
      ]
    });
  }

  console.log("Seed complete");
  console.log("Admin:", admin.email, "Admin123!");
  console.log("Customer:", customer.email, "Customer123!");
  await mongoose.disconnect();
};

seed().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
