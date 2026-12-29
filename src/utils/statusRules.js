const STATUS_HISTORY = {
  Pending: ["Picked Up", "Cancelled"],
  "Picked Up": ["In Transit", "Cancelled"],
  "In Transit": ["Out for Delivery", "Cancelled"],
  "Out for Delivery": ["Delivered", "Cancelled"],
  Delivered: [],
  Cancelled: []
};

const canChangeStatus = (from, to) =>
  Array.isArray(STATUS_HISTORY[from]) && STATUS_HISTORY[from].includes(to);

export { STATUS_HISTORY, canChangeStatus };
