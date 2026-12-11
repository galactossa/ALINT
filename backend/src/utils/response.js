/**
 * Format response standar untuk semua API endpoint
 */

export const success = (res, data, message = "Success", status = 200) => {
  return res.status(status).json({
    success: true,
    message,
    data,
  });
};

export const error = (res, message = "Error", status = 400, details = null) => {
  return res.status(status).json({
    success: false,
    message,
    ...(details && { details }),
  });
};

export const paginated = (res, data, page, limit, total) => {
  return res.status(200).json({
    success: true,
    data,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
};
