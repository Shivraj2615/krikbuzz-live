import express from "express";
import { askMatch } from "../controllers/askMatchController.js";

const router = express.Router();

router.post("/:id/ask", askMatch);

export default router;