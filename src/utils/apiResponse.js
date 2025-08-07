const successResponse = (res, data, message, statusCode) => {
  return res.status(statusCode || 200).json({
    status: "success",
    message,
    data: data || null,
  });
};

const errorResponse = (res, message, statusCode, errors) => {
  return res.status(statusCode || 500).json({
    status: "error",
    message: message || "Something went wrong",
    errors: errors || null,
  });
};

export { successResponse, errorResponse };
