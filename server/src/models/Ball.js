import mongoose from "mongoose";

const ballSchema = new mongoose.Schema(
    {
        match: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true,
        },
        matchCycle: {
            type: Number,
            required: true,
            default: 1,
        },
        seq: {
            type: Number,
            required: true,
        },
        innings: {
            type: Number,
            required: true,
        },
        over: {
            type: Number,
            required: true,
        },
        ballInOver: {
            type: Number,
            default: null,
        },
        batsmanRuns: {
            type: Number,
            default: 0,
        },
        extras: {
            type: Number,
            default: 0,
        },
        totalRuns: {
            type: Number,
            required: true,
        },
        extraType: {
            type: String,
            enum: ["none", "wide", "no-ball", "bye", "leg-bye"],
            default: "none",
        },
        isLegalDelivery: {
            type: Boolean,
            default: true,
        },
        isWicket: {
            type: Boolean,
            default: false,
        },
        wicketType: {
            type: String,
            default: null,
        },
        playerOut: {
            type: String,
            default: null,
        },
        commentary: {
            type: String,
            default: "",
        },
    },
    { timestamps: true }
);

// A sequence number must be unique within a match.
ballSchema.index({ match: 1, seq: 1 }, { unique: true });

// Useful for retrieving a particular innings in delivery order.
ballSchema.index({ match: 1, innings: 1, seq: 1 });

ballSchema.index({ match: 1, matchCycle: 1, seq: 1, });

// Automatically delete ball records older than 3 days (72 hours).
ballSchema.index({ createdAt: 1 }, { expireAfterSeconds: 259200 });

const Ball = mongoose.model("Ball", ballSchema);

export default Ball;