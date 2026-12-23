const validateBall = (ball) => {
    const {
        batsmanRuns,
        extras,
        totalRuns,
        extraType,
        isLegalDelivery,
        isWicket,
    } = ball;

    const validExtraTypes = [
        "none",
        "wide",
        "no-ball",
        "bye",
        "leg-bye",
    ];

    if (
        !Number.isInteger(batsmanRuns) ||
        !Number.isInteger(extras) ||
        !Number.isInteger(totalRuns) ||
        batsmanRuns < 0 ||
        extras < 0 ||
        totalRuns < 0
    ) {
        throw new Error("Invalid run values");
    }

    if (totalRuns !== batsmanRuns + extras) {
        throw new Error("Total runs do not match runs and extras");
    }

    if (!validExtraTypes.includes(extraType)) {
        throw new Error("Invalid extra type");
    }

    if (typeof isLegalDelivery !== "boolean") {
        throw new Error("Invalid delivery status");
    }

    if (typeof isWicket !== "boolean") {
        throw new Error("Invalid wicket status");
    }

    if (
        (extraType === "wide" || extraType === "no-ball") &&
        isLegalDelivery
    ) {
        throw new Error("Wide and no-ball cannot be legal deliveries");
    }

    return true;
};

export { validateBall };