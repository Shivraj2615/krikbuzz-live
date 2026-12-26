
import Ball from "../../models/Ball.js";
import { generateCommentaries } from "./commentaryService.js";
import { broadcastCommentary } from "../../websocket/wsServer.js";

const BATCH_SIZE = 5;
const PROCESS_INTERVAL = 15000;

const INITIAL_RETRY_DELAY = 15000;
const MAX_RETRY_DELAY = 120000;

const pendingBallIds = [];
const queuedBallIds = new Set();

let isProcessing = false;
let retryDelay = INITIAL_RETRY_DELAY;
let nextRetryAt = 0;

// Add a ball to the commentary queue.
export const processBallCommentary = (ballId) => {
    const id = ballId.toString();

    if (queuedBallIds.has(id)) return;

    queuedBallIds.add(id);
    pendingBallIds.push(id);
};

// Process a batch of pending balls.
const processBatch = async () => {
    if (isProcessing || pendingBallIds.length === 0) return;

    // Respect retry backoff after a failure.
    if (Date.now() < nextRetryAt) return;

    isProcessing = true;

    const batchIds = pendingBallIds.splice(0, BATCH_SIZE);

    try {
        const balls = await Ball.find({
            _id: { $in: batchIds },
        }).lean();

        if (balls.length === 0) {
            batchIds.forEach((id) => queuedBallIds.delete(id));
            return;
        }

        // Maintain original sequence order.
        balls.sort((a, b) => a.seq - b.seq);

        const commentaries = await generateCommentaries(balls);

        const commentaryMap = new Map(
            commentaries.map((item) => [
                Number(item.seq),
                item.commentary?.trim(),
            ])
        );

        const failedIds = [];

        for (const ball of balls) {
            const commentary = commentaryMap.get(ball.seq);

            if (!commentary) {
                console.error(
                    `Missing commentary for ball ${ball.seq}`
                );

                failedIds.push(ball._id.toString());
                continue;
            }

            try {
                await Ball.updateOne(
                    { _id: ball._id },
                    { $set: { commentary } }
                );

                console.log(
                    `AI commentary saved for ball ${ball.seq}: ${commentary}`
                );

                broadcastCommentary("demo", {
                    seq: ball.seq,
                    commentary,
                });

                queuedBallIds.delete(ball._id.toString());

            } catch (error) {
                console.error(
                    `Failed to save commentary for ball ${ball.seq}:`,
                    error.message
                );

                failedIds.push(ball._id.toString());
            }
        }

        // Remove IDs for balls that no longer exist.
        const foundIds = new Set(
            balls.map((ball) => ball._id.toString())
        );

        batchIds.forEach((id) => {
            if (!foundIds.has(id)) {
                queuedBallIds.delete(id);
            }
        });

        if (failedIds.length > 0) {
            // Retry only unsuccessful balls.
            pendingBallIds.unshift(...failedIds);

            retryDelay = Math.min(
                retryDelay * 2,
                MAX_RETRY_DELAY
            );

            nextRetryAt = Date.now() + retryDelay;

            console.log(
                `Retrying ${failedIds.length} commentaries in ${retryDelay / 1000} seconds.`
            );
        } else {
            // Reset retry delay after a successful batch.
            retryDelay = INITIAL_RETRY_DELAY;
            nextRetryAt = 0;
        }

    } catch (error) {
        console.error("Commentary batch failed:", error.message);

        // Retry the entire batch, preserving its original order.
        pendingBallIds.unshift(...batchIds);

        retryDelay = Math.min(
            retryDelay * 2,
            MAX_RETRY_DELAY
        );

        nextRetryAt = Date.now() + retryDelay;

        console.log(
            `Retrying commentary batch in ${retryDelay / 1000} seconds.`
        );

    } finally {
        isProcessing = false;
    }
};

// Process one batch every 15 seconds.
setInterval(() => {
    processBatch();
}, PROCESS_INTERVAL);
