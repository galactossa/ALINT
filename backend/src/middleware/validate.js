import { error } from "../utils/response.js";

/**
 * Middleware: Validasi request body
 * @param {Function} validatorFn - Fungsi yang menerima body & mengembalikan { valid, errors }
 */
export const validate = (validatorFn) => {
  return (req, res, next) => {
    const { valid, errors } = validatorFn(req.body);

    if (!valid) {
      return error(res, "Validasi gagal.", 422, errors);
    }

    next();
  };
};

/**
 * Validator sederhana untuk field wajib
 * @param {string[]} requiredFields
 */
export const requireFields = (requiredFields = []) => {
  return (body) => {
    const errors = {};
    for (const field of requiredFields) {
      if (
        !body[field] ||
        (typeof body[field] === "string" && !body[field].trim())
      ) {
        errors[field] = `Field '${field}' wajib diisi.`;
      }
    }
    return {
      valid: Object.keys(errors).length === 0,
      errors,
    };
  };
};
