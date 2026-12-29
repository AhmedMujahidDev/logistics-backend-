import { ZodError } from "zod";

const notFound = (req, res) => {
  res.status(404).json({ success: false, message: `Not found: ${req.originalUrl}` });
};

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || res.statusCode || 500;
  if (statusCode < 400) statusCode = 500;

  if (err instanceof ZodError) {
    statusCode = 400;
  }

  if (err.code === 11000) {
    statusCode = 409;
  }

  let message = err.message || "Internal server error";
  if (err instanceof ZodError) {
    message = err.errors.map((issue) => issue.message).join(", ");
  }
  if (err.code === 11000) {
    message = "Duplicate value";
  }

  const payload = { success: false, message };
  if (process.env.NODE_ENV === "development") payload.stack = err.stack;
  res.status(statusCode).json(payload);
};

export { notFound, errorHandler };
