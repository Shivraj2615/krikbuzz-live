
import { useEffect, useState } from "react";
import {
    createPrediction,
    getMyPredictions,
} from "../../services/predictionService";

function PredictionPanel({ match }) {
    const [bucket, setBucket] = useState("6-10");
    const [predictions, setPredictions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const currentInnings = match.innings?.find(
        (innings) => innings.inningsNumber === match.currentInnings
    );

    const currentOver = currentInnings
        ? Math.floor(currentInnings.legalBalls / 6) + 1
        : 1;

    // Fetch the user's prediction history.
    const loadPredictions = async () => {
        try {
            const data = await getMyPredictions(match.id);
            setPredictions(data.predictions || []);
            setError("");
        } catch (err) {
            console.error("Prediction history error:", err);
            setError("Unable to load prediction history.");
        } finally {
            setLoading(false);
        }
    };

    // Load initially and refresh every 5 seconds.
    useEffect(() => {
        loadPredictions();

        const interval = setInterval(() => {
            loadPredictions();
        }, 5000);

        return () => clearInterval(interval);
    }, [match.id]);

    // Find the prediction for the current over.
    const currentPrediction = predictions.find(
        (prediction) =>
            prediction.innings === match.currentInnings &&
            prediction.over === currentOver
    );

    const alreadyPredicted = Boolean(currentPrediction);

    const isLocked =
        match.status !== "live" ||
        alreadyPredicted ||
        currentOver > 20;

    // Submit a new prediction.
    const handleSubmit = async (event) => {
        event.preventDefault();

        try {
            setSubmitting(true);
            setError("");
            setMessage("");

            await createPrediction(match.id, {
                innings: match.currentInnings,
                over: currentOver,
                bucket,
            });

            setMessage("Prediction submitted successfully!");

            await loadPredictions();
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to submit prediction."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="card prediction-panel">
            <div className="prediction-heading">
                <div>
                    <h3>Predict the Over</h3>
                    <p>Predict total runs scored in the over.</p>
                </div>

                <span className="prediction-badge">
                    {alreadyPredicted
                        ? "Submitted"
                        : isLocked
                            ? "Locked"
                            : "Open"}
                </span>
            </div>

            <div className="prediction-info">
                <div>
                    <span>Innings</span>
                    <strong>{match.currentInnings}</strong>
                </div>

                <div>
                    <span>Current Over</span>
                    <strong>{currentOver}</strong>
                </div>
            </div>

            {loading ? (
                <p>Loading predictions...</p>
            ) : alreadyPredicted ? (
                <div className="prediction-result">
                    <p>Your prediction for this over</p>
                    <h2>{currentPrediction.bucket} runs</h2>

                    <span>
                        {currentPrediction.status === "scored"
                            ? `You earned ${currentPrediction.points} points`
                            : "Waiting for over completion"}
                    </span>
                </div>
            ) : isLocked ? (
                <div className="prediction-locked">
                    {match.status !== "live"
                        ? "Predictions are unavailable for this match."
                        : currentOver > 20
                            ? "All overs are completed."
                            : "This over is locked."}
                </div>
            ) : (
                <form onSubmit={handleSubmit}>
                    <div className="prediction-options">
                        {["0-5", "6-10", "11+"].map((option) => (
                            <button
                                type="button"
                                key={option}
                                className={`prediction-option ${bucket === option ? "selected" : ""
                                    }`}
                                onClick={() => setBucket(option)}
                            >
                                {option}
                            </button>
                        ))}
                    </div>

                    <button
                        type="submit"
                        className="prediction-submit"
                        disabled={submitting}
                    >
                        {submitting ? "Submitting..." : "Submit Prediction"}
                    </button>
                </form>
            )}

            {message && <p className="prediction-success">{message}</p>}
            {error && <p className="prediction-error">{error}</p>}

            {/* Prediction History */}
            <div className="prediction-history">
                <h3>Your Prediction History</h3>

                {loading ? (
                    <p>Loading history...</p>
                ) : predictions.length === 0 ? (
                    <p>No predictions yet.</p>
                ) : (
                    [...predictions]
                        .sort(
                            (a, b) =>
                                b.innings - a.innings || b.over - a.over
                        )
                        .map((prediction) => (
                            <div
                                className="prediction-history-item"
                                key={prediction._id}
                            >
                                <div>
                                    <strong>
                                        Innings {prediction.innings} · Over {prediction.over}
                                    </strong>
                                    <p>Predicted: {prediction.bucket} runs</p>
                                </div>

                                <div className="prediction-history-points">
                                    {prediction.status === "scored" ? (
                                        <>
                                            <strong>+{prediction.points} pts</strong>
                                            <span>Actual: {prediction.actualRuns} runs</span>
                                        </>
                                    ) : (
                                        <span>Pending</span>
                                    )}
                                </div>
                            </div>
                        ))
                )}
            </div>
        </div>
    );
}

export default PredictionPanel;
