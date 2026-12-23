const randomItem = (items) => {
    return items[Math.floor(Math.random() * items.length)];
};

export const generateBall = () => {
    const outcome = Math.random();

    // 5% chance of a wide
    if (outcome < 0.05) {
        const extras = randomItem([1, 1, 1, 2]);

        return {
            batsmanRuns: 0,
            extras,
            totalRuns: extras,
            extraType: "wide",
            isLegalDelivery: false,
            isWicket: false,
        };
    }

    // 5% chance of a no-ball
    if (outcome < 0.10) {
        const batsmanRuns = randomItem([0, 0, 1, 2, 4, 6]);
        const extras = 1;

        return {
            batsmanRuns,
            extras,
            totalRuns: batsmanRuns + extras,
            extraType: "no-ball",
            isLegalDelivery: false,
            isWicket: false,
        };
    }

    // 4% chance of a wicket on a legal delivery
    if (outcome < 0.14) {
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

    // Normal legal delivery
    const batsmanRuns = randomItem([0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 4, 6]);

    return {
        batsmanRuns,
        extras: 0,
        totalRuns: batsmanRuns,
        extraType: "none",
        isLegalDelivery: true,
        isWicket: false,
    };
};