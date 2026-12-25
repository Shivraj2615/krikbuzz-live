
const possibleRuns = [0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 4, 6];

const getRandomRuns = () => {
    return possibleRuns[
        Math.floor(Math.random() * possibleRuns.length)
    ];
};

export const generateBall = ({ preventWicket = false } = {}) => {
    const random = Math.random();

    // Wide: 1 extra run, no wicket.
    if (random < 0.05) {
        return {
            batsmanRuns: 0,
            extras: 1,
            totalRuns: 1,
            extraType: "wide",
            isLegalDelivery: false,
            isWicket: false,
            wicketType: null,
            playerOut: null,
        };
    }

    // No-ball: batter can score runs, plus 1 extra.
    if (random < 0.10) {
        const batsmanRuns = getRandomRuns();

        return {
            batsmanRuns,
            extras: 1,
            totalRuns: batsmanRuns + 1,
            extraType: "no-ball",
            isLegalDelivery: false,
            isWicket: false,
            wicketType: null,
            playerOut: null,
        };
    }

    // Wicket only when not prevented by the previous no-ball.
    if (!preventWicket && random < 0.14) {
        return {
            batsmanRuns: 0,
            extras: 0,
            totalRuns: 0,
            extraType: "none",
            isLegalDelivery: true,
            isWicket: true,
            wicketType: "bowled",
            playerOut: "Batter",
        };
    }

    // Normal legal delivery.
    const batsmanRuns = getRandomRuns();

    return {
        batsmanRuns,
        extras: 0,
        totalRuns: batsmanRuns,
        extraType: "none",
        isLegalDelivery: true,
        isWicket: false,
        wicketType: null,
        playerOut: null,
    };
};
