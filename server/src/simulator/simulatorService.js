
import mongoose from "mongoose";

import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import { generateBall } from "./ballGenerator.js";
import { calculateScore } from "../services/scoringService.js";
import { validateBall } from "../utils/ballUtils.js";

import { broadcastBall } from "../websocket/wsServer.js";

const MAX_LEGAL_BALLS = 120;

// Creates a fresh innings object.
const createInnings = (inningsNumber, battingTeam, bowlingTeam) => ({
    inningsNumber,
    battingTeam,
    bowlingTeam,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
});

// Checks whether an innings has ended.
const isInningsComplete = (innings) => {
    return (
        innings.wickets >= 10 ||
        innings.legalBalls >= MAX_LEGAL_BALLS
    );
};

// Advances to the next innings or resets the demo cycle.
const advanceInningsIfComplete = (match) => {
    const innings = match.innings[match.currentInnings - 1];

    if (!innings || !isInningsComplete(innings)) {
        return false;
    }

    if (match.currentInnings === 1) {
        // Start Australia's second innings.
        match.innings.push(
            createInnings(2, match.teamB, match.teamA)
        );

        match.currentInnings = 2;

        console.log("First innings completed. Second innings started.");
    } else {
        // Both innings completed. Start a fresh demo cycle.
        match.innings = [
            createInnings(1, match.teamA, match.teamB),
        ];

        match.currentInnings = 1;

        console.log("Demo match cycle completed. Starting again.");
    }

    // Important: Do not reset match.lastSeq.
    return true;
};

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

            // Handles an innings that was already complete
            // before this simulator tick.
            advanceInningsIfComplete(match);

            const inningsIndex = match.currentInnings - 1;
            const innings = match.innings[inningsIndex];

            if (!innings) {
                throw new Error("Current innings not found");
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

            await ball.save({ session });

            // Update the current innings scoreboard.
            innings.runs = updatedScore.runs;
            innings.wickets = updatedScore.wickets;
            innings.legalBalls = updatedScore.legalBalls;

            match.lastSeq = seq;

            generatedEvent = ball.toObject();

            // If this delivery completed the innings,
            // advance immediately within the same transaction.
            advanceInningsIfComplete(match);

            await match.save({ session });
        });

        console.log(
            `Ball #${generatedEvent.seq}: ${generatedEvent.totalRuns} runs`
        );

        // Broadcast only after transaction commits.
        broadcastBall("demo", generatedEvent);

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
