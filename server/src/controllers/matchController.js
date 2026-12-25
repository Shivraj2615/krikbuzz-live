import Match from "../models/Match.js";
import Ball from "../models/Ball.js";

import {
    getOvers,
    getRunRate,
} from "../services/scoringService.js";

// GET /api/matches
export const getMatches = async (req, res) => {
    try {
        const matches = await Match.find().sort({ createdAt: -1 });

        const formattedMatches = matches.map((match) => ({
            id: match.matchKey,
            matchCycle: match.matchCycle,
            teamA: match.teamA,
            teamB: match.teamB,
            status: match.status,
            currentInnings: match.currentInnings,
            lastSeq: match.lastSeq,

            innings: match.innings.map((innings) => ({
                inningsNumber: innings.inningsNumber,
                battingTeam: innings.battingTeam,
                bowlingTeam: innings.bowlingTeam,
                runs: innings.runs,
                wickets: innings.wickets,
                legalBalls: innings.legalBalls,
                overs: getOvers(innings.legalBalls),
                runRate: getRunRate(
                    innings.runs,
                    innings.legalBalls
                ),
            })),
        }));

        return res.status(200).json({
            count: formattedMatches.length,
            matches: formattedMatches,
        });
    } catch (error) {
        console.error("Get matches error:", error.message);

        return res.status(500).json({
            message: "Failed to retrieve matches",
        });
    }
};

// GET /api/matches/:id/balls?since=0
export const getMatchBalls = async (req, res) => {
    try {
        const { id } = req.params;
        const since = req.query.since ?? "0";

        // Validate sequence number
        if (!/^\d+$/.test(since)) {
            return res.status(400).json({
                message: "Invalid sequence number",
            });
        }

        const sinceSeq = Number(since);

        if (!Number.isSafeInteger(sinceSeq)) {
            return res.status(400).json({
                message: "Sequence number is too large",
            });
        }

        // Find match using its public match key
        const match = await Match.findOne({
            matchKey: id,
        });

        if (!match) {
            return res.status(404).json({
                message: "Match not found",
            });
        }

        // Retrieve all events after the requested sequence
        const balls = await Ball.find({
            match: match._id,
            matchCycle: match.matchCycle,
            seq: { $gt: sinceSeq },
        })
            .sort({ seq: 1 })
            .lean();

        return res.status(200).json({
            matchId: match.matchKey,
            matchCycle: match.matchCycle,
            requestedSince: sinceSeq,
            latestSeq: match.lastSeq,
            count: balls.length,
            balls: balls.map((ball) => ({
                seq: ball.seq,
                innings: ball.innings,
                matchCycle: ball.matchCycle,
                over: ball.over,
                ballInOver: ball.ballInOver,
                batsmanRuns: ball.batsmanRuns,
                extras: ball.extras,
                totalRuns: ball.totalRuns,
                extraType: ball.extraType,
                isLegalDelivery: ball.isLegalDelivery,
                isWicket: ball.isWicket,
                wicketType: ball.wicketType,
                playerOut: ball.playerOut,
                commentary: ball.commentary,
            })),
        });
    } catch (error) {
        console.error("Get match balls error:", error.message);

        return res.status(500).json({
            message: "Failed to retrieve ball events",
        });
    }
};