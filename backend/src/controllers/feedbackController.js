import { Feedback } from "../models/index.js";
import { success, error } from "../utils/response.js";
import { getRequestUserId } from "../utils/requestUser.js";

export const createFeedback = async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);

  const body = req.body || {};
  const rating = Number(body.rating);
  const comment = typeof body.comment === "string" ? body.comment.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return error(res, "Rating harus berupa angka 1 sampai 5.", 422);
  }

  const feedback = await Feedback.create({
    user_id: userId,
    rating,
    comment: comment || null,
  });
  return success(res, feedback, "Feedback berhasil disimpan.", 201);
};
