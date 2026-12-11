import { Router } from "express";
import * as feedbackController from "../controllers/feedbackController.js";
import * as moduleController from "../controllers/moduleController.js";
import * as myLearningController from "../controllers/myLearningController.js";
import * as progressController from "../controllers/progressController.js";
import * as quizController from "../controllers/quizController.js";
import { authMiddleware } from "../middleware/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.use(authMiddleware);

// Modules
router.get("/modules", asyncHandler(moduleController.listModules));
router.get("/modules/:id", asyncHandler(moduleController.getModule));

// Progress (sub-bab)
router.post("/progress/sub-bab", asyncHandler(progressController.recordSubBabProgress));
router.post(
  "/progress/sections",
  asyncHandler(progressController.recordChapterSectionProgress),
);
router.delete(
  "/progress/module/:moduleId",
  asyncHandler(progressController.resetModuleProgress),
);
router.post("/materials/:subBabId/complete", asyncHandler(progressController.completeSubBab));

// Quizzes
router.get("/quizzes/:id", asyncHandler(quizController.getQuiz));
router.post("/quizzes/:id/start", asyncHandler(quizController.startFinalExam));
router.post("/quizzes/:id/submit", asyncHandler(quizController.submitQuiz));
router.get(
  "/quizzes/attempts/:attemptId/review",
  asyncHandler(quizController.getQuizAttemptReview),
);

// My Learning
router.get("/my-learning", asyncHandler(myLearningController.getMyLearning));

// Feedback
router.post("/feedback", asyncHandler(feedbackController.createFeedback));

export default router;
