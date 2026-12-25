
import api from "./api";

export const sendChatMessage = async (matchId, text) => {
    const response = await api.post(`/matches/${matchId}/chat`, {
        text,
    });

    return response.data;
};
