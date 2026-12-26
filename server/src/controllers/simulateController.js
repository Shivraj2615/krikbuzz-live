import { simulateBall } from "../simulator/simulatorService.js";

export const simulateMatch = async (req, res) => {
    try {
        const ball = await simulateBall(req.params.id);

        return res.status(200).json({
            message: "Ball simulated successfully.",
            ball: {
                seq: ball.seq,
                innings: ball.innings,
                over: ball.over,
                ballInOver: ball.ballInOver,
                batsmanRuns: ball.batsmanRuns,
                extras: ball.extras,
                totalRuns: ball.totalRuns,
                isWicket: ball.isWicket,
            },
        });
    } catch (error) {
        console.error("Manual simulation error:", error.message);

        if (error.message === "Live demo match not found") {
            return res.status(404).json({
                message: "Live match not found.",
            });
        }

        return res.status(500).json({
            message: "Failed to simulate ball.",
        });
    }
};
