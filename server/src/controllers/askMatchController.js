import { answerMatchQuestion } from "../services/ai/askMatchService.js";

export const askMatch = async (req, res) => {
    try {
        const { question } = req.body;

        // Validate the question.
        if (
            typeof question !== "string" ||
            !question.trim() ||
            question.trim().length > 500
        ) {
            return res.status(400).json({
                message: "Please provide a valid question (maximum 500 characters).",
            });
        }

        const answer = await answerMatchQuestion(
            req.params.id,
            question.trim()
        );

        return res.status(200).json({ answer });
    } catch (error) {
        console.error("Ask Match error:", error.message);

        if (error.message === "Match not found.") {
            return res.status(404).json({
                message: error.message,
            });
        }

        return res.status(503).json({
            message: "Unable to answer your question right now. Please try again.",
        });
    }
};