import {
    calculateScore,
    getOvers,
    getRunRate,
} from "../services/scoringService.js";

import { validateBall } from "../utils/ballUtils.js";

let innings = {
    runs: 0,
    wickets: 0,
    legalBalls: 0,
};

const deliveries = [
    {
        batsmanRuns: 1,
        extras: 0,
        totalRuns: 1,
        extraType: "none",
        isLegalDelivery: true,
        isWicket: false,
    },
    {
        batsmanRuns: 4,
        extras: 0,
        totalRuns: 4,
        extraType: "none",
        isLegalDelivery: true,
        isWicket: false,
    },
    {
        batsmanRuns: 0,
        extras: 1,
        totalRuns: 1,
        extraType: "wide",
        isLegalDelivery: false,
        isWicket: false,
    },
];

for (const ball of deliveries) {
    validateBall(ball);
    innings = calculateScore(innings, ball);
}

console.log("Final innings:", innings);
console.log("Overs:", getOvers(innings.legalBalls));
console.log("Run rate:", getRunRate(innings.runs, innings.legalBalls));