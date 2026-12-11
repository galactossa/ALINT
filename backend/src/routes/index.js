import { Router } from "express";
import authRoutes from "./authRoutes.js";
import learningRoutes from "./learningRoutes.js";
import adminRoutes from "./adminRoutes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/admin", adminRoutes);
router.use("/", learningRoutes);

export default router;
