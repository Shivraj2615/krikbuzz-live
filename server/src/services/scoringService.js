const calculateScore = (innings, ball) => {
    const updatedInnings = { ...innings };

    // Add total runs, including extras
    updatedInnings.runs += ball.totalRuns;

    // Count legal deliveries only
    if (ball.isLegalDelivery) {
        updatedInnings.legalBalls += 1;
    }

    // Update wickets
    if (ball.isWicket) {
        updatedInnings.wickets += 1;
    }

    return updatedInnings;
};

const getOvers = (legalBalls) => {
    const completedOvers = Math.floor(legalBalls / 6);
    const remainingBalls = legalBalls % 6;

    return `${completedOvers}.${remainingBalls}`;
};

const getRunRate = (runs, legalBalls) => {
    if (legalBalls === 0) return 0;

    return Number((runs / (legalBalls / 6)).toFixed(2));
};

export { calculateScore, getOvers, getRunRate };