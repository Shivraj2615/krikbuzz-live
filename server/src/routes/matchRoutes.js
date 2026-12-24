import express from "express";

import {
    getMatches,
    getMatchBalls,
} from "../controllers/matchController.js";

import { protect } from "../middlewares/authMiddleware.js";

import { createPrediction, getMyPredictions } from "../controllers/predictionController.js";

import { getLeaderboard } from "../controllers/leaderboardController.js";

const router = express.Router();

router.get("/", getMatches);
router.get("/:id/balls", getMatchBalls);

router.get("/:id/leaderboard", getLeaderboard);

router.post("/:id/predictions", protect, createPrediction);
router.get("/:id/predictions/me", protect, getMyPredictions);

export default router;