import mongoose from "mongoose";

const inningsSchema = new mongoose.Schema(
    {
        inningsNumber: {
            type: Number,
            required: true,
        },
        battingTeam: {
            type: String,
            required: true,
        },
        bowlingTeam: {
            type: String,
            required: true,
        },
        runs: {
            type: Number,
            default: 0,
        },
        wickets: {
            type: Number,
            default: 0,
        },
        legalBalls: {
            type: Number,
            default: 0,
        },
    },
    { _id: false }
);

const matchSchema = new mongoose.Schema(
    {
        matchKey: {
            type: String,
            required: true,
            unique: true,
        },
        teamA: {
            type: String,
            required: true,
        },
        teamB: {
            type: String,
            required: true,
        },
        status: {
            type: String,
            enum: ["upcoming", "live", "completed"],
            default: "upcoming",
        },
        currentInnings: {
            type: Number,
            default: 1,
        },
        innings: {
            type: [inningsSchema],
            default: [],
        },
        lastSeq: {
            type: Number,
            default: 0,
        },
        matchCycle: {
            type: Number,
            default: 1,
            min: 1,
        },
    },
    { timestamps: true }
);

const Match = mongoose.model("Match", matchSchema);

export default Match;