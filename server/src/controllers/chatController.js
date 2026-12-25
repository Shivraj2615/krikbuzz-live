
import Chat from "../models/Chat.js";
import Match from "../models/Match.js";
import { moderateMessage } from "../services/ai/moderationService.js";
import { broadcastChat } from "../websocket/wsServer.js";

export const sendChatMessage = async (req, res) => {
    try {
        const { text } = req.body;
        const { id } = req.params;

        // 1. Validate message.
        if (!text || typeof text !== "string" || !text.trim()) {
            return res.status(400).json({
                message: "Message cannot be empty.",
            });
        }

        const messageText = text.trim();

        if (messageText.length > 500) {
            return res.status(400).json({
                message: "Message cannot exceed 500 characters.",
            });
        }

        // 2. Find the match.
        const match = await Match.findOne({ matchKey: id });

        if (!match) {
            return res.status(404).json({
                message: "Match not found.",
            });
        }

        // 3. Moderate the message using AI.
        let moderation;

        try {
            moderation = await moderateMessage(messageText);
        } catch (error) {
            console.error("Chat moderation failed:", error.message);

            return res.status(503).json({
                message: "Message moderation is temporarily unavailable.",
            });
        }

        // 4. Reject abusive messages.
        if (!moderation.approved) {
            return res.status(422).json({
                message: "Your message was blocked by AI moderation.",
                category: moderation.category,
                reason: moderation.reason,
            });
        }

        // 5. Save approved message.
        const userId = req.user._id || req.user.id;

        const chatMessage = await Chat.create({
            match: match._id,
            user: userId,
            text: messageText,
        });

        // 6. Populate sender information.
        const populatedMessage = await Chat.findById(chatMessage._id)
            .populate("user", "name")
            .lean();

        const chatPayload = {
            id: populatedMessage._id,
            matchId: id,
            userId: populatedMessage.user._id,
            userName: populatedMessage.user.name,
            text: populatedMessage.text,
            createdAt: populatedMessage.createdAt,
        };

        broadcastChat(id, chatPayload);

        // 7. Return approved message.
        return res.status(201).json({
            message: "Message sent successfully.",
            chat: chatPayload,
        });
    } catch (error) {
        console.error("Send chat message error:", error);

        return res.status(500).json({
            message: "Unable to send chat message.",
        });
    }
};
