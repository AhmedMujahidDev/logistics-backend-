const calculatePrice = (deliveryType, weightKg) => {
  if (!["Standard", "Express"].includes(deliveryType)) {
    const error = new Error("Invalid delivery type");
    error.statusCode = 400;
    throw error;
  }
  if (typeof weightKg !== "number" || !Number.isFinite(weightKg) || weightKg <= 0) {
    const error = new Error("Weight must be greater than 0");
    error.statusCode = 400;
    throw error;
  }

  return deliveryType === "Standard"
    ? 200 + 80 * weightKg
    : 350 + 130 * weightKg;
};

export default calculatePrice;
