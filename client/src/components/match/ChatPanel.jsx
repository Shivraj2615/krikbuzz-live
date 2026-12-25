
import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { sendChatMessage } from "../../services/chatService";
import { useAuth } from "../../context/AuthContext";

function ChatPanel({ messages, onSendMessage }) {
    const { user } = useAuth();

    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    const messagesEndRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth",
        });
    }, [messages]);

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!text.trim() || sending) return;

        try {
            setSending(true);
            setError("");

            const data = await sendChatMessage("demo", text.trim());

            // Show the sent message immediately.
            onSendMessage(data.chat);

            setText("");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to send message. Please try again."
            );
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="card chat-panel">
            <div className="chat-heading">
                <div>
                    <h3>Live Chat</h3>
                    <p>Discuss the match with other fans.</p>
                </div>
                <span className="chat-live-badge">LIVE</span>
            </div>

            <div className="chat-messages">
                {messages.length === 0 ? (
                    <div className="chat-empty">
                        No messages yet. Start the conversation!
                    </div>
                ) : (
                    messages.map((message) => {
                        const isOwnMessage =
                            String(message.userId) ===
                            String(user?._id || user?.id);

                        return (
                            <div
                                className={`chat-message ${isOwnMessage ? "own-message" : ""
                                    }`}
                                key={message.id}
                            >
                                <div className="chat-message-header">
                                    <strong>
                                        {message.userName}
                                        {isOwnMessage && " (You)"}
                                    </strong>

                                    <span>
                                        {new Date(message.createdAt).toLocaleTimeString(
                                            [],
                                            {
                                                hour: "2-digit",
                                                minute: "2-digit",
                                            }
                                        )}
                                    </span>
                                </div>

                                <p>{message.text}</p>
                            </div>
                        );
                    })
                )}

                <div ref={messagesEndRef} />
            </div>

            {error && <p className="chat-error">{error}</p>}

            <form className="chat-form" onSubmit={handleSubmit}>
                <input
                    type="text"
                    placeholder="Share your thoughts..."
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    maxLength={500}
                    disabled={sending}
                />

                <button
                    type="submit"
                    disabled={sending || !text.trim()}
                    aria-label="Send message"
                >
                    <Send size={18} />
                </button>
            </form>

            <p className="chat-character-count">
                {text.length}/500 characters
            </p>
        </div>
    );
}

export default ChatPanel;
