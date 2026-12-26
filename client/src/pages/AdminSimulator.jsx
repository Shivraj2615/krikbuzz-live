
import { useState } from "react";
import {
    Play,
    Activity,
    AlertCircle,
    CheckCircle2,
    CircleDot,
    Trophy,
    Hash,
    RefreshCw,
} from "lucide-react";

import api from "../services/api";

function AdminSimulator() {
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");

    const generateBall = async () => {
        setLoading(true);
        setError("");
        setResult(null);

        try {
            const response = await api.post("/matches/demo/simulate");
            setResult(response.data.ball);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Failed to generate a ball. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="admin-simulator">

            <div className="admin-page-heading">
                <div className="admin-heading-icon">
                    <Activity size={25} />
                </div>

                <div>
                    <span className="admin-eyebrow">ADMINISTRATION</span>
                    <h1>Simulator Control</h1>
                    <p>
                        Manage and manually trigger the live demo match.
                    </p>
                </div>
            </div>

            <section className="simulator-card">

                <div className="simulator-card-top">
                    <div>
                        <span className="admin-eyebrow">DEMO MATCH</span>
                        <h2>India <span>vs</span> Australia</h2>
                        <p>Live cricket simulation</p>
                    </div>

                    <div className="simulator-live-badge">
                        <span />
                        LIVE
                    </div>
                </div>

                <div className="simulator-divider" />

                <div className="simulator-info">
                    <div className="simulator-info-icon">
                        <RefreshCw size={19} />
                    </div>

                    <div>
                        <h3>Manual Ball Generation</h3>
                        <p>
                            Generate one delivery instantly. The automatic
                            simulator continues running independently.
                        </p>
                    </div>
                </div>

                <button
                    className="generate-ball-btn"
                    onClick={generateBall}
                    disabled={loading}
                >
                    {loading ? (
                        <>
                            <RefreshCw size={18} className="simulator-spin" />
                            Generating Delivery...
                        </>
                    ) : (
                        <>
                            <Play size={18} fill="currentColor" />
                            Generate One Ball
                        </>
                    )}
                </button>

                {error && (
                    <div className="simulator-error">
                        <AlertCircle size={19} />
                        <span>{error}</span>
                    </div>
                )}

                {result && (
                    <div className="simulator-result">

                        <div className="result-heading">
                            <div className="result-success-icon">
                                <CheckCircle2 size={21} />
                            </div>

                            <div>
                                <h3>Delivery Generated</h3>
                                <p>Ball successfully added to the match.</p>
                            </div>
                        </div>

                        <div className="result-stats">

                            <div className="result-stat">
                                <Hash size={17} />
                                <span>Sequence</span>
                                <strong>#{result.seq}</strong>
                            </div>

                            <div className="result-stat">
                                <Activity size={17} />
                                <span>Innings</span>
                                <strong>{result.innings}</strong>
                            </div>

                            <div className="result-stat">
                                <CircleDot size={17} />
                                <span>Over</span>
                                <strong>{result.over + 1}</strong>
                            </div>

                            <div className="result-stat">
                                <Trophy size={17} />
                                <span>Runs</span>
                                <strong>{result.totalRuns}</strong>
                            </div>

                        </div>

                        <div className="result-footer">
                            <span>
                                Ball: {result.ballInOver ?? "Extra delivery"}
                            </span>

                            <span className={result.isWicket ? "wicket-result" : ""}>
                                {result.isWicket ? "Wicket" : "No wicket"}
                            </span>
                        </div>

                    </div>
                )}

            </section>

            <div className="admin-note">
                <Activity size={17} />
                <p>
                    Manual simulation uses the same scoring, persistence,
                    WebSocket broadcasting and AI commentary pipeline as
                    automatic ball generation.
                </p>
            </div>

        </main>
    );
}

export default AdminSimulator;
