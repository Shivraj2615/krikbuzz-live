
import Ball from "../../models/Ball.js";

import {
    generateGeminiCommentaries,
    generateGroqCommentaries,
} from "./commentaryService.js";

import { broadcastCommentary } from "../../websocket/wsServer.js";

// -------------------- CONFIGURATION --------------------

const BATCH_SIZE = 6;
const MAX_BATCH_WAIT = 18 * 1000;
const PROCESS_INTERVAL = 1000;

// Respect each provider's RPM limit.
const GEMINI_REQUEST_INTERVAL = 4000;
const GROQ_REQUEST_INTERVAL = 6000;

// When both providers are unavailable, check again after one hour.
const BOTH_PROVIDERS_RETRY_INTERVAL = 60 * 60 * 1000;

// If an error provides no retry duration, use one hour.
const DEFAULT_PROVIDER_PAUSE = 60 * 60 * 1000;

// -------------------- QUEUE --------------------

const pendingBallIds = [];
const queuedBallIds = new Set();
const queuedAt = new Map();

let isProcessing = false;

// -------------------- PROVIDER STATE --------------------

const providers = {
    gemini: {
        generate: generateGeminiCommentaries,
        requestInterval: GEMINI_REQUEST_INTERVAL,
        blockedUntil: 0,
        lastRequestAt: 0,
    },

    groq: {
        generate: generateGroqCommentaries,
        requestInterval: GROQ_REQUEST_INTERVAL,
        blockedUntil: 0,
        lastRequestAt: 0,
    },
};

// Alternate providers whenever both are available.
let preferredProvider = "gemini";

// Non-zero means both providers are currently unavailable.
let bothProvidersUnavailableUntil = 0;

// -------------------- FALLBACK COMMENTARY --------------------

const createFallbackCommentary = (ball) => {
    if (ball.isWicket) {
        return "That's a wicket! A big moment in the match.";
    }

    if (ball.extraType === "wide") {
        return "Wide delivery. An extra run added to the total.";
    }

    if (ball.extraType === "no-ball") {
        return `No-ball! ${ball.totalRuns} run(s) added to the total.`;
    }

    if (ball.extraType === "bye") {
        return `${ball.totalRuns} bye run(s) added to the total.`;
    }

    if (ball.extraType === "leg-bye") {
        return `${ball.totalRuns} leg-bye run(s) added to the total.`;
    }

    if (ball.batsmanRuns === 6) {
        return "SIX! That's a maximum.";
    }

    if (ball.batsmanRuns === 4) {
        return "FOUR! Nicely struck to the boundary.";
    }

    if (ball.totalRuns === 0) {
        return "Dot ball. No runs from that delivery.";
    }

    return `${ball.totalRuns} run(s) from that delivery.`;
};

// -------------------- RETRY TIME EXTRACTION --------------------

const extractRetryDelay = (error) => {
    const message = String(error?.message || error || "");

    // Example: "Please try again in 14m24s"
    const minutesAndSeconds = message.match(
        /(?:try again|retry) in\s*(\d+)\s*m\s*(\d+(?:\.\d+)?)\s*s/i
    );

    if (minutesAndSeconds) {
        const minutes = Number(minutesAndSeconds[1]);
        const seconds = Number(minutesAndSeconds[2]);

        return (minutes * 60 + seconds) * 1000;
    }

    // Example: "Please retry in 35s"
    const secondsOnly = message.match(
        /(?:try again|retry) in\s*(\d+(?:\.\d+)?)\s*s/i
    );

    if (secondsOnly) {
        return Number(secondsOnly[1]) * 1000;
    }

    // Example: retryDelay: "864s"
    const retryDelay = message.match(
        /retryDelay["']?\s*:\s*["']?(\d+(?:\.\d+)?)s/i
    );

    if (retryDelay) {
        return Number(retryDelay[1]) * 1000;
    }

    // Check standard Retry-After headers when available.
    const retryAfter =
        error?.headers?.get?.("retry-after") ??
        error?.response?.headers?.["retry-after"];

    if (retryAfter) {
        const seconds = Number(retryAfter);

        if (Number.isFinite(seconds)) {
            return seconds * 1000;
        }

        const dateDelay = Date.parse(retryAfter) - Date.now();

        if (Number.isFinite(dateDelay) && dateDelay > 0) {
            return dateDelay;
        }
    }

    return null;
};

// -------------------- PROVIDER AVAILABILITY --------------------

const canUseProvider = (name, force = false) => {
    const provider = providers[name];

    if (!force && Date.now() < provider.blockedUntil) {
        return false;
    }

    if (
        Date.now() - provider.lastRequestAt <
        provider.requestInterval
    ) {
        return false;
    }

    return true;
};

// -------------------- REQUEST ONE PROVIDER --------------------

const requestProvider = async (name, balls, force = false) => {
    const provider = providers[name];

    if (!canUseProvider(name, force)) {
        console.log(
            `[Commentary] ${name} is currently in cooldown.`
        );

        return null;
    }

    provider.lastRequestAt = Date.now();

    try {
        console.log(
            `[Commentary] Sending batch to ${name}.`
        );

        const result = await provider.generate(balls);

        // Provider successfully responded.
        provider.blockedUntil = 0;

        console.log(
            `[Commentary] ${name} successfully generated ${result.length} commentaries.`
        );

        return result;
    } catch (error) {
        const retryDelay =
            extractRetryDelay(error) || DEFAULT_PROVIDER_PAUSE;

        provider.blockedUntil = Date.now() + retryDelay;

        console.error(
            `[Commentary] ${name} unavailable. Retrying in approximately ${Math.ceil(
                retryDelay / 60000
            )} minute(s).`
        );

        console.error(error.message);

        return null;
    }
};

// -------------------- SELECT AVAILABLE PROVIDER --------------------

const generateBatchCommentaries = async (balls, recoveryProbe = false) => {
    const firstProvider = preferredProvider;

    const secondProvider =
        firstProvider === "gemini" ? "groq" : "gemini";

    // Try the preferred provider first.
    let result = await requestProvider(
        firstProvider,
        balls,
        recoveryProbe
    );

    if (result) {
        preferredProvider = secondProvider;
        bothProvidersUnavailableUntil = 0;

        return result;
    }

    // If the first provider fails, immediately try the other.
    result = await requestProvider(
        secondProvider,
        balls,
        recoveryProbe
    );

    if (result) {
        preferredProvider = firstProvider;
        bothProvidersUnavailableUntil = 0;

        return result;
    }

    // Both providers failed.
    bothProvidersUnavailableUntil =
        Date.now() + BOTH_PROVIDERS_RETRY_INTERVAL;

    console.error(
        "[Commentary] Both providers unavailable. Using local fallback for the next hour."
    );

    return null;
};

// -------------------- SAVE AND BROADCAST --------------------

const saveAndBroadcastCommentaries = async (commentaries, balls) => {
    const ballBySeq = new Map(
        balls.map((ball) => [ball.seq, ball])
    );

    for (const item of commentaries) {
        const ball = ballBySeq.get(item.seq);

        if (!ball) continue;

        await Ball.updateOne(
            { _id: ball._id },
            {
                $set: {
                    commentary: item.commentary,
                },
            }
        );

        broadcastCommentary("demo", {
            seq: item.seq,
            commentary: item.commentary,
        });
    }
};

// -------------------- QUEUE MANAGEMENT --------------------

const removeQueuedBall = (id) => {
    queuedBallIds.delete(id);
    queuedAt.delete(id);
};

const clearPendingQueue = () => {
    for (const id of pendingBallIds) {
        removeQueuedBall(id);
    }

    pendingBallIds.length = 0;
};

// -------------------- PROCESS ONE BALL --------------------

export const processBallCommentary = async (ballId) => {
    try {
        const ball = await Ball.findById(ballId).lean();

        if (!ball) {
            console.warn(
                `[Commentary] Ball not found: ${ballId}`
            );

            return;
        }

        // Always save and broadcast fallback immediately.
        const fallback = createFallbackCommentary(ball);

        await Ball.updateOne(
            { _id: ball._id },
            {
                $set: {
                    commentary: fallback,
                },
            }
        );

        broadcastCommentary("demo", {
            seq: ball.seq,
            commentary: fallback,
        });

        const id = ball._id.toString();

        if (queuedBallIds.has(id)) {
            return;
        }

        // During a complete provider outage, do not build
        // a large backlog of old commentary jobs.
        if (
            Date.now() < bothProvidersUnavailableUntil
        ) {
            return;
        }

        queuedBallIds.add(id);
        queuedAt.set(id, Date.now());
        pendingBallIds.push(id);

    } catch (error) {
        console.error(
            "[Commentary] Failed to process ball:",
            error.message
        );
    }
};

// -------------------- PROCESS BATCH --------------------

const processBatch = async () => {
    if (isProcessing || pendingBallIds.length === 0) {
        return;
    }

    const now = Date.now();

    const recoveryProbe =
        bothProvidersUnavailableUntil > 0 &&
        now >= bothProvidersUnavailableUntil;

    // Do not process anything before the recovery time.
    if (
        bothProvidersUnavailableUntil > now &&
        !recoveryProbe
    ) {
        return;
    }

    const oldestId = pendingBallIds[0];

    const oldestQueuedAt =
        queuedAt.get(oldestId) || now;

    const batchReady =
        pendingBallIds.length >= BATCH_SIZE ||
        now - oldestQueuedAt >= MAX_BATCH_WAIT;

    if (!batchReady) {
        return;
    }

    const batchIds = pendingBallIds.splice(
        0,
        BATCH_SIZE
    );

    isProcessing = true;

    try {
        const balls = await Ball.find({
            _id: { $in: batchIds },
        }).lean();

        balls.sort((a, b) => a.seq - b.seq);

        if (balls.length === 0) {
            return;
        }

        console.log(
            `[Commentary] Processing ${balls.length} ball(s), seq ${balls[0].seq}-${balls[balls.length - 1].seq}.`
        );

        const commentaries =
            await generateBatchCommentaries(
                balls,
                recoveryProbe
            );

        if (commentaries) {
            await saveAndBroadcastCommentaries(
                commentaries,
                balls
            );
        } else {
            // Both providers failed. Keep fallback commentary
            // and discard any jobs accumulated during this attempt.
            clearPendingQueue();
        }

    } catch (error) {
        console.error(
            "[Commentary] Batch processing failed:",
            error.message
        );
    } finally {
        for (const id of batchIds) {
            removeQueuedBall(id);
        }

        isProcessing = false;
    }
};

// -------------------- START WORKER --------------------

setInterval(() => {
    processBatch().catch((error) => {
        console.error(
            "[Commentary] Worker error:",
            error.message
        );
    });
}, PROCESS_INTERVAL);

console.log(
    "[Commentary] Worker started: round-robin providers, six-ball batches, 18-second maximum wait, one-hour outage recovery."
);
