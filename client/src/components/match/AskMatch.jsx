import { useState } from "react";
import { MessageCircle, Send, Sparkles } from "lucide-react";
import { askMatchQuestion } from "../../services/aiService";

function AskMatch({ matchId = "demo" }) {
    const [question, setQuestion] = useState("");
    const [answer, setAnswer] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleAsk = async (e) => {
        e.preventDefault();

        if (!question.trim() || loading) return;

        try {
            setLoading(true);
            setError("");
            setAnswer("");

            const data = await askMatchQuestion(
                matchId,
                question.trim()
            );

            setAnswer(data.answer);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to get an answer. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="ask-match-panel">
            <div className="ask-match-heading">
                <div className="ask-match-icon">
                    <Sparkles size={20} />
                </div>

                <div>
                    <h3>Ask Match AI</h3>
                    <p>Ask anything about the live match.</p>
                </div>
            </div>

            <form onSubmit={handleAsk} className="ask-match-form">
                <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="What's the current score?"
                    maxLength={500}
                    disabled={loading}
                />

                <button
                    type="submit"
                    disabled={loading || !question.trim()}
                    aria-label="Ask question"
                >
                    <Send size={17} />
                    {loading ? "Asking..." : "Ask"}
                </button>
            </form>

            {loading && (
                <p className="ask-match-loading">
                    <Sparkles size={15} />
                    Analyzing match data...
                </p>
            )}

            {error && (
                <p className="ask-match-error" role="alert">
                    {error}
                </p>
            )}

            {answer && (
                <div className="ask-match-answer" aria-live="polite">
                    <div className="ask-match-answer-title">
                        <MessageCircle size={16} />
                        <strong>AI Answer</strong>
                    </div>

                    <p>{answer}</p>
                </div>
            )}
        </section>
    );
}

export default AskMatch;