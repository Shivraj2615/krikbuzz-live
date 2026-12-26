
import mongoose from "mongoose";

import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import { generateBall } from "./ballGenerator.js";
import { calculateScore } from "../services/scoringService.js";
import { scoreCompletedOver } from "../services/predictionService.js";

import { validateBall } from "../utils/ballUtils.js";
import { broadcastBall } from "../websocket/wsServer.js";
import { processBallCommentary } from "../services/ai/commentaryWorker.js";

const MAX_LEGAL_BALLS = 120;

const createInnings = (inningsNumber, battingTeam, bowlingTeam) => ({
    inningsNumber,
    battingTeam,
    bowlingTeam,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
});

const isInningsComplete = (innings) => {
    return (
        innings.wickets >= 10 ||
        innings.legalBalls >= MAX_LEGAL_BALLS
    );
};

const advanceInningsIfComplete = (match) => {
    const innings = match.innings[match.currentInnings - 1];

    if (!innings || !isInningsComplete(innings)) {
        return false;
    }

    if (match.currentInnings === 1) {
        match.innings.push(
            createInnings(2, match.teamB, match.teamA)
        );

        match.currentInnings = 2;

        console.log("First innings completed. Second innings started.");
    } else {
        match.innings = [
            createInnings(1, match.teamA, match.teamB),
        ];

        match.currentInnings = 1;
        match.matchCycle += 1;

        console.log(
            `Demo match cycle ${match.matchCycle - 1} completed. Starting cycle ${match.matchCycle}.`
        );
    }

    return true;
};

const simulateBall = async (matchKey = "demo") => {
    const session = await mongoose.startSession();

    try {
        let generatedEvent;
        let completedOver = null;

        await session.withTransaction(async () => {
            const match = await Match.findOne({
                matchKey,
                status: "live",
            }).session(session);

            if (!match) {
                throw new Error("Live demo match not found");
            }

            advanceInningsIfComplete(match);

            const inningsIndex = match.currentInnings - 1;
            const innings = match.innings[inningsIndex];

            if (!innings) {
                throw new Error("Current innings not found");
            }

            const previousBall = await Ball.findOne({
                match: match._id,
                matchCycle: match.matchCycle,
                innings: match.currentInnings,
            })
                .sort({ seq: -1 })
                .session(session);

            const preventWicket = previousBall?.extraType === "no-ball";

            const outcome = generateBall({ preventWicket });

            validateBall(outcome);

            const updatedScore = calculateScore(
                innings.toObject(),
                outcome
            );

            const seq = match.lastSeq + 1;
            const legalBallsBeforeDelivery = innings.legalBalls;

            const overNumber =
                Math.floor(legalBallsBeforeDelivery / 6);

            const currentCycle = match.matchCycle;

            const ball = new Ball({
                match: match._id,
                matchCycle: currentCycle,
                seq,
                innings: match.currentInnings,
                over: overNumber,
                ballInOver: outcome.isLegalDelivery
                    ? (legalBallsBeforeDelivery % 6) + 1
                    : null,
                ...outcome,
            });

            await ball.save({ session });

            innings.runs = updatedScore.runs;
            innings.wickets = updatedScore.wickets;
            innings.legalBalls = updatedScore.legalBalls;

            match.lastSeq = seq;

            generatedEvent = ball.toObject();

            // Determine whether this over or innings has finished.
            const inningsCompleted = isInningsComplete(updatedScore);

            const overCompleted =
                inningsCompleted ||
                (
                    outcome.isLegalDelivery &&
                    updatedScore.legalBalls > 0 &&
                    updatedScore.legalBalls % 6 === 0
                );

            if (overCompleted) {
                completedOver = {
                    matchId: match._id,
                    matchCycle: currentCycle,
                    innings: match.currentInnings,
                    over: overNumber,
                };
            }

            // Advance innings after recording the completed over.
            advanceInningsIfComplete(match);

            await match.save({ session });
        });

        // Broadcast immediately after the transaction commits.
        broadcastBall("demo", generatedEvent);

        console.log(
            `Ball #${generatedEvent.seq}: ${generatedEvent.totalRuns} runs`
        );

        // Generate AI commentary without blocking the simulator.
        processBallCommentary(generatedEvent._id);

        // Score predictions outside the match transaction.
        if (completedOver) {
            try {
                const result = await scoreCompletedOver(completedOver);

                console.log("Prediction scoring completed:", result);
            } catch (error) {
                console.error(
                    "Prediction scoring failed:",
                    error.message
                );
            }
        }

        return generatedEvent;
    } finally {
        await session.endSession();
    }
};


let simulatorStopFunction = null;

export const startSimulator = () => {
    // Prevent multiple automatic simulation loops.
    if (simulatorStopFunction) {
        console.log("Simulator is already running");
        return simulatorStopFunction;
    }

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

    simulatorStopFunction = () => {
        if (stopped) return;

        stopped = true;
        clearTimeout(timer);
        simulatorStopFunction = null;

        console.log("Cricket simulator stopped");
    };

    tick();

    return simulatorStopFunction;
};

export { simulateBall };