
import Match from "../models/Match.js";
import Prediction from "../models/Prediction.js";

export const getLeaderboard = async (req, res) => {
    try {
        const { id } = req.params;

        const match = await Match.findOne({ matchKey: id });

        if (!match) {
            return res.status(404).json({
                message: "Match not found",
            });
        }

        const leaderboard = await Prediction.aggregate([
            {
                $match: {
                    match: match._id,
                    status: "scored",
                },
            },
            {
                $group: {
                    _id: "$user",
                    totalPoints: { $sum: "$points" },
                    correctPredictions: {
                        $sum: {
                            $cond: [{ $eq: ["$points", 10] }, 1, 0],
                        },
                    },
                    totalPredictions: { $sum: 1 },
                },
            },
            {
                $sort: {
                    totalPoints: -1,
                    correctPredictions: -1,
                },
            },
            {
                $lookup: {
                    from: "users",
                    localField: "_id",
                    foreignField: "_id",
                    as: "user",
                },
            },
            {
                $unwind: "$user",
            },
            {
                $project: {
                    _id: 0,
                    userId: "$_id",
                    name: "$user.name",
                    totalPoints: 1,
                    correctPredictions: 1,
                    totalPredictions: 1,
                },
            },
        ]);

        const rankedLeaderboard = leaderboard.map((entry, index) => ({
            rank: index + 1,
            ...entry,
        }));

        return res.status(200).json({
            matchId: id,
            leaderboard: rankedLeaderboard,
        });
    } catch (error) {
        console.error("Leaderboard error:", error);

        return res.status(500).json({
            message: "Failed to fetch leaderboard",
        });
    }
};
