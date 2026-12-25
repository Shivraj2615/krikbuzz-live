
import mongoose from "mongoose";

const predictionSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        match: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true,
        },

        matchCycle: {
            type: Number,
            required: true,
            min: 1,
        },

        innings: {
            type: Number,
            required: true,
            min: 1,
            max: 2,
        },

        over: {
            type: Number,
            required: true,
            min: 0,
            max: 19,
        },

        bucket: {
            type: String,
            enum: ["0-5", "6-10", "11+"],
            required: true,
        },

        actualRuns: {
            type: Number,
            default: null,
        },

        points: {
            type: Number,
            default: null,
        },

        status: {
            type: String,
            enum: ["pending", "scored"],
            default: "pending",
        },
    },
    {
        timestamps: true,
    }
);

// One prediction per user, per match, innings and over.
predictionSchema.index(
    {
        user: 1,
        match: 1,
        matchCycle: 1,
        innings: 1,
        over: 1,
    },
    {
        unique: true,
    }
);

const Prediction = mongoose.model(
    "Prediction",
    predictionSchema
);

export default Prediction;
