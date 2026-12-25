
import Ball from "../models/Ball.js";
import Prediction from "../models/Prediction.js";

const BUCKETS = ["0-5", "6-10", "11+"];

const getBucket = (runs) => {
    if (runs <= 5) return "0-5";
    if (runs <= 10) return "6-10";
    return "11+";
};

const calculatePoints = (predictedBucket, actualBucket) => {
    const predictedIndex = BUCKETS.indexOf(predictedBucket);
    const actualIndex = BUCKETS.indexOf(actualBucket);

    const difference = Math.abs(predictedIndex - actualIndex);

    if (difference === 0) return 10;
    if (difference === 1) return 3;

    return 0;
};

export const scoreCompletedOver = async ({
    matchId,
    matchCycle,
    innings,
    over,
}) => {
    // 1. Find all deliveries in this over
    const balls = await Ball.find({
        match: matchId,
        matchCycle,
        innings,
        over,
    }).lean();

    if (balls.length === 0) {
        throw new Error("No ball events found for this over");
    }

    // 2. Calculate total runs, including extras
    const actualRuns = balls.reduce(
        (total, ball) => total + ball.totalRuns,
        0
    );

    // 3. Determine actual bucket
    const actualBucket = getBucket(actualRuns);

    // 4. Find pending predictions
    const predictions = await Prediction.find({
        match: matchId,
        matchCycle,
        innings,
        over,
        status: "pending",
    });

    // 5. Calculate points for each prediction
    for (const prediction of predictions) {
        prediction.actualRuns = actualRuns;
        prediction.points = calculatePoints(
            prediction.bucket,
            actualBucket
        );
        prediction.status = "scored";

        await prediction.save();
    }

    return {
        innings,
        over,
        actualRuns,
        actualBucket,
        predictionsScored: predictions.length,
    };
};
