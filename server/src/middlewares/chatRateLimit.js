
const messageRequests = new Map();

const WINDOW_MS = 10 * 1000;
const MAX_MESSAGES = 5;

export const chatRateLimit = (req, res, next) => {
    const userId = req.user?._id?.toString() || req.user?.id;

    if (!userId) {
        return res.status(401).json({
            message: "Authentication required.",
        });
    }

    const now = Date.now();

    // Get this user's previous message timestamps.
    const userRequests = messageRequests.get(userId) || [];

    // Keep only requests made within the last 10 seconds.
    const recentRequests = userRequests.filter(
        (timestamp) => now - timestamp < WINDOW_MS
    );

    // Reject if the user has already sent 5 messages.
    if (recentRequests.length >= MAX_MESSAGES) {
        const retryAfter = Math.ceil(
            (WINDOW_MS - (now - recentRequests[0])) / 1000
        );

        messageRequests.set(userId, recentRequests);

        return res.status(429).json({
            message: "Too many messages. Please try again later.",
            retryAfter,
        });
    }

    // Record this request.
    recentRequests.push(now);
    messageRequests.set(userId, recentRequests);

    next();
};
