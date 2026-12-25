
import api from "./api";

// Submit a prediction.
export const createPrediction = async (matchId, predictionData) => {
    const response = await api.post(
        `/matches/${matchId}/predictions`,
        predictionData
    );

    return response.data;
};

// Get logged-in user's prediction history.
export const getMyPredictions = async (matchId) => {
    const response = await api.get(
        `/matches/${matchId}/predictions/me`
    );

    return response.data;
};

// Get match leaderboard.
export const getLeaderboard = async (matchId) => {
    const response = await api.get(
        `/matches/${matchId}/leaderboard`
    );

    return response.data;
};
