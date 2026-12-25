import api from "./api";

export const askMatchQuestion = async (matchId, question) => {
    const response = await api.post(
        `/matches/${matchId}/ask`,
        { question }
    );

    return response.data;
};