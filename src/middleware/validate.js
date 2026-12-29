const validate = (schema, property = "body") => (req, res, next) => {
  const result = schema.safeParse(req[property]);
  if (!result.success) {
    result.error.statusCode = 400;
    return next(result.error);
  }
  req[property] = result.data;
  next();
};

export default validate;
