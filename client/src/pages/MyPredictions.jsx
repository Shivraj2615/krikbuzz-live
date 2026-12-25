
import { useEffect, useState } from "react";
import { getMyPredictions } from "../services/predictionService";

function MyPredictions() {
    const [predictions, setPredictions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadPredictions = async () => {
        try {
            setLoading(true);
            setError("");

            const data = await getMyPredictions("demo");

            setPredictions(data.predictions || []);
        } catch (err) {
            console.error("Prediction history error:", err);

            setError(
                err.response?.data?.message ||
                "Unable to load your prediction history."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPredictions();
    }, []);

    const totalPoints = predictions.reduce(
        (total, prediction) =>
            total + (prediction.points || 0),
        0
    );

    const scoredPredictions = predictions.filter(
        (prediction) => prediction.status === "scored"
    );

    const pendingPredictions = predictions.filter(
        (prediction) => prediction.status === "pending"
    );

    const sortedPredictions = [...predictions].sort(
        (a, b) =>
            (b.matchCycle || 1) - (a.matchCycle || 1) ||
            b.innings - a.innings ||
            b.over - a.over
    );

    return (
        <div className="page-container my-predictions-page">
            <div className="page-heading">
                <div>
                    <h1>My Predictions</h1>
                    <p>Track your predictions and performance.</p>
                </div>

                <button
                    className="prediction-submit"
                    onClick={loadPredictions}
                    disabled={loading}
                >
                    {loading ? "Refreshing..." : "Refresh"}
                </button>
            </div>

            {loading ? (
                <div className="page-state">
                    <p>Loading your predictions...</p>
                </div>
            ) : error ? (
                <div className="page-state">
                    <p className="prediction-error">{error}</p>

                    <button
                        className="prediction-submit"
                        onClick={loadPredictions}
                    >
                        Try Again
                    </button>
                </div>
            ) : (
                <>
                    <div className="prediction-summary-grid">
                        <div className="card">
                            <span>Total Predictions</span>
                            <h2>{predictions.length}</h2>
                        </div>

                        <div className="card">
                            <span>Total Points</span>
                            <h2>{totalPoints}</h2>
                        </div>

                        <div className="card">
                            <span>Scored</span>
                            <h2>{scoredPredictions.length}</h2>
                        </div>

                        <div className="card">
                            <span>Pending</span>
                            <h2>{pendingPredictions.length}</h2>
                        </div>
                    </div>

                    <div className="card prediction-history-card">
                        <h2>Prediction History</h2>

                        {sortedPredictions.length === 0 ? (
                            <div className="prediction-empty">
                                <h3>No predictions yet</h3>
                                <p>
                                    Visit the Match Centre and make your
                                    first over prediction.
                                </p>
                            </div>
                        ) : (
                            <div className="prediction-history-list">
                                {sortedPredictions.map((prediction) => (
                                    <div
                                        className="prediction-history-item"
                                        key={prediction._id}
                                    >
                                        <div className="prediction-history-details">
                                            <strong>
                                                Cycle {prediction.matchCycle || 1}
                                                {" · "}
                                                Innings {prediction.innings}
                                                {" · "}
                                                Over {prediction.over + 1}
                                            </strong>

                                            <p>
                                                Predicted: {prediction.bucket} runs
                                            </p>

                                            {prediction.status === "scored" && (
                                                <span>
                                                    Actual: {prediction.actualRuns} runs
                                                </span>
                                            )}
                                        </div>

                                        <div className="prediction-history-points">
                                            {prediction.status === "scored" ? (
                                                <>
                                                    <strong>
                                                        +{prediction.points} pts
                                                    </strong>
                                                    <span>Scored</span>
                                                </>
                                            ) : (
                                                <span>Pending</span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

export default MyPredictions;
