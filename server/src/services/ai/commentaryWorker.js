
import Ball from "../../models/Ball.js";
import { generateCommentaries } from "./commentaryService.js";
import { broadcastCommentary } from "../../websocket/wsServer.js";

const BATCH_SIZE = 5;
const PROCESS_INTERVAL = 15000;

const pendingBallIds = [];
const queuedBallIds = new Set();

let isProcessing = false;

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

        for (const ball of balls) {
            const commentary = commentaryMap.get(ball.seq);

            if (!commentary) {
                throw new Error(
                    `Missing commentary for ball sequence ${ball.seq}`
                );
            }

            await Ball.updateOne(
                { _id: ball._id },
                { $set: { commentary } }
            );

            console.log(
                `AI commentary saved for ball ${ball.seq}: ${commentary}`
            );

            // Broadcast the updated commentary to connected users.
            broadcastCommentary("demo", {
                seq: ball.seq,
                commentary,
            });
        }

        batchIds.forEach((id) => queuedBallIds.delete(id));

    } catch (error) {
        console.error("Commentary batch failed:", error.message);

        // Put failed balls back into the queue.
        pendingBallIds.push(...batchIds);

    } finally {
        isProcessing = false;
    }
};

// Process one batch every 15 seconds.
setInterval(() => {
    processBatch();
}, PROCESS_INTERVAL);
