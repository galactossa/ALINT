import { Router } from "express";
import * as adminController from "../controllers/adminController.js";
import { authMiddleware } from "../middleware/auth.js";
import { uploadModuleImage } from "../middleware/moduleUpload.js";
import { adminOnly } from "../middleware/requireRole.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.use(authMiddleware, adminOnly);

router.get("/modules", asyncHandler(adminController.listModules));
router.post("/modules", uploadModuleImage, asyncHandler(adminController.createModule));
router.put("/modules/:id", uploadModuleImage, asyncHandler(adminController.updateModule));
router.delete("/modules/:id", asyncHandler(adminController.deleteModule));

router.get("/babs", asyncHandler(adminController.listBabs));
router.post("/babs", asyncHandler(adminController.createBab));
router.put("/babs/:id", asyncHandler(adminController.updateBab));
router.delete("/babs/:id", asyncHandler(adminController.deleteBab));

router.get("/sub-babs", asyncHandler(adminController.listSubBabs));
router.post("/sub-babs", asyncHandler(adminController.createSubBab));
router.put("/sub-babs/:id", asyncHandler(adminController.updateSubBab));
router.delete("/sub-babs/:id", asyncHandler(adminController.deleteSubBab));

router.get("/quizzes", asyncHandler(adminController.listQuizzes));
router.post("/quizzes", asyncHandler(adminController.createQuiz));
router.put("/quizzes/:id", asyncHandler(adminController.updateQuiz));
router.delete("/quizzes/:id", asyncHandler(adminController.deleteQuiz));

router.get("/questions", asyncHandler(adminController.listQuestions));
router.post("/questions", asyncHandler(adminController.createQuestion));
router.put("/questions/:id", asyncHandler(adminController.updateQuestion));
router.delete("/questions/:id", asyncHandler(adminController.deleteQuestion));

router.get("/users", asyncHandler(adminController.listUsers));
router.get("/feedbacks", asyncHandler(adminController.listFeedback));

// Keep route aliases used by the existing admin UI.
router.post("/modules/:moduleId/chapters", asyncHandler(adminController.createChapter));
router.put("/chapters/:chapterId", asyncHandler(adminController.updateChapter));
router.delete("/chapters/:chapterId", asyncHandler(adminController.deleteChapter));
router.post("/chapters/:chapterId/materials", asyncHandler(adminController.createMaterial));
router.put("/materials/:materialId", asyncHandler(adminController.updateMaterial));
router.delete("/materials/:materialId", asyncHandler(adminController.deleteMaterial));
router.post("/modules/:moduleId/quizzes", asyncHandler(adminController.createQuiz));
router.post("/quizzes/:quizId/questions", asyncHandler(adminController.createQuestion));
router.get("/feedback", asyncHandler(adminController.listFeedback));

export default router;
