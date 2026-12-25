
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import Prediction from "../models/Prediction.js";

export const createPrediction = async (req, res) => {
    try {
        const { innings, over, bucket } = req.body;
        const { id } = req.params;

        // 1. Validate input
        if (
            !Number.isInteger(innings) ||
            !Number.isInteger(over) ||
            ![1, 2].includes(innings) ||
            over < 0 ||
            over > 19 ||
            !["0-5", "6-10", "11+"].includes(bucket)
        ) {
            return res.status(400).json({
                message: "Invalid prediction details",
            });
        }

        // 2. Find match
        const match = await Match.findOne({ matchKey: id });

        if (!match) {
            return res.status(404).json({
                message: "Match not found",
            });
        }

        if (match.status !== "live") {
            return res.status(400).json({
                message: "Predictions are available only for live matches",
            });
        }

        // 3. Only allow predictions for the current innings
        if (innings !== match.currentInnings) {
            return res.status(400).json({
                message: "This is not the current innings",
            });
        }

        const currentInnings = match.innings.find(
            (item) => item.inningsNumber === innings
        );

        if (!currentInnings) {
            return res.status(400).json({
                message: "Innings not found",
            });
        }

        // 4. Determine the current over
        const currentOver =
            Math.floor(currentInnings.legalBalls / 6);

        if (over !== currentOver) {
            return res.status(400).json({
                message: `You can only predict over ${currentOver}`,
            });
        }

        // 5. Check whether this over has already started
        // This also catches wides and no-balls.
        const overStarted = await Ball.exists({
            match: match._id,
            matchCycle: match.matchCycle,
            innings,
            over,
        });

        if (overStarted) {
            return res.status(400).json({
                message: "Predictions are locked because this over has started",
            });
        }

        // 6. Save prediction
        const userId = req.user._id || req.user.id;

        const prediction = await Prediction.create({
            user: userId,
            match: match._id,
            matchCycle: match.matchCycle,
            innings,
            over,
            bucket,
        });

        return res.status(201).json({
            message: "Prediction submitted successfully",
            prediction,
        });
    } catch (error) {
        // Duplicate compound unique index error
        if (error.code === 11000) {
            return res.status(409).json({
                message: "You have already predicted for this over",
            });
        }

        console.error("Prediction error:", error);

        return res.status(500).json({
            message: "Failed to submit prediction",
        });
    }
};


export const getMyPredictions = async (req, res) => {
    try {
        const { id } = req.params;

        const match = await Match.findOne({ matchKey: id });

        if (!match) {
            return res.status(404).json({
                message: "Match not found",
            });
        }

        const userId = req.user._id || req.user.id;

        const predictions = await Prediction.find({
            match: match._id,
            user: userId,
        })
            .sort({ matchCycle: -1, innings: 1, over: 1 })
            .lean();

        const totalPoints = predictions.reduce(
            (total, prediction) => total + (prediction.points || 0),
            0
        );

        return res.status(200).json({
            matchId: id,
            currentMatchCycle: match.matchCycle,
            totalPredictions: predictions.length,
            scoredPredictions: predictions.filter(
                (prediction) => prediction.status === "scored"
            ).length,
            pendingPredictions: predictions.filter(
                (prediction) => prediction.status === "pending"
            ).length,
            totalPoints,
            predictions,
        });
    } catch (error) {
        console.error("Prediction history error:", error);

        return res.status(500).json({
            message: "Failed to fetch prediction history",
        });
    }
};

