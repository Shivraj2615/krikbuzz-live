
import express from "express";

import { sendChatMessage } from "../controllers/chatController.js";
import { protect } from "../middlewares/authMiddleware.js";
import { chatRateLimit } from "../middlewares/chatRateLimit.js";

const router = express.Router();

router.post("/:id/chat", protect, chatRateLimit, sendChatMessage);

export default router;
