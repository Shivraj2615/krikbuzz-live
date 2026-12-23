import mongoose from "mongoose";

import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import { generateBall } from "./ballGenerator.js";
import { calculateScore } from "../services/scoringService.js";
import { validateBall } from "../utils/ballUtils.js";

const simulateBall = async () => {
    const session = await mongoose.startSession();

    try {
        let generatedEvent;

        await session.withTransaction(async () => {
            const match = await Match.findOne({
                matchKey: "demo",
                status: "live",
            }).session(session);

            if (!match) {
                throw new Error("Live demo match not found");
            }

            const inningsIndex = match.currentInnings - 1;
            const innings = match.innings[inningsIndex];

            if (!innings || innings.wickets >= 10) {
                throw new Error("Current innings is complete");
            }

            const outcome = generateBall();

            validateBall(outcome);

            const updatedScore = calculateScore(
                innings.toObject(),
                outcome
            );

            const seq = match.lastSeq + 1;
            const legalBallsBeforeDelivery = innings.legalBalls;

            const ball = new Ball({
                match: match._id,
                seq,
                innings: match.currentInnings,
                over: Math.floor(legalBallsBeforeDelivery / 6) + 1,
                ballInOver: outcome.isLegalDelivery
                    ? (legalBallsBeforeDelivery % 6) + 1
                    : null,
                ...outcome,
            });

            // Persist the event and updated scoreboard together.
            await ball.save({ session });

            innings.runs = updatedScore.runs;
            innings.wickets = updatedScore.wickets;
            innings.legalBalls = updatedScore.legalBalls;

            match.lastSeq = seq;

            await match.save({ session });

            generatedEvent = ball.toObject();
        });

        console.log(
            `Ball #${generatedEvent.seq}: ${generatedEvent.totalRuns} runs`
        );

        return generatedEvent;
    } finally {
        await session.endSession();
    }
};

export const startSimulator = () => {
    console.log("Cricket simulator started");

    let stopped = false;
    let timer;

    const tick = async () => {
        if (stopped) return;

        try {
            await simulateBall();
        } catch (error) {
            console.error("Simulator error:", error.message);
        }

        if (!stopped) {
            timer = setTimeout(tick, 3000);
        }
    };

    tick();

    return () => {
        stopped = true;
        clearTimeout(timer);
        console.log("Cricket simulator stopped");
    };
};