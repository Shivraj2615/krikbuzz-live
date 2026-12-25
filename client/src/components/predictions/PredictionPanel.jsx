
import { useEffect, useState } from "react";

import {
    createPrediction,
    getMyPredictions,
} from "../../services/predictionService";

function getBucket(runs) {
    if (runs <= 5) return "0-5";
    if (runs <= 10) return "6-10";
    return "11+";
}

function calculatePoints(predictedBucket, actualRuns) {
    const buckets = ["0-5", "6-10", "11+"];

    const difference = Math.abs(
        buckets.indexOf(predictedBucket) -
        buckets.indexOf(getBucket(actualRuns))
    );

    if (difference === 0) return 10;
    if (difference === 1) return 3;
    return 0;
}

function PredictionPanel({ match, balls = [] }) {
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
        ? Math.floor(currentInnings.legalBalls / 6)
        : 0;

    const currentCycle = match.matchCycle || 1;

    const loadPredictions = async () => {
        try {
            const data = await getMyPredictions(match.id);

            setPredictions(data.predictions || []);
            setError("");
        } catch (err) {
            console.error("Prediction history error:", err);

            setError(
                err.response?.data?.message ||
                "Unable to load predictions."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setLoading(true);
        loadPredictions();

        const interval = setInterval(loadPredictions, 5000);

        return () => clearInterval(interval);
    }, [match.id]);

    const currentPrediction = predictions.find(
        (prediction) =>
            prediction.matchCycle === currentCycle &&
            prediction.innings === match.currentInnings &&
            prediction.over === currentOver
    );

    const alreadyPredicted = Boolean(currentPrediction);

    const isOverStarted = balls.some(
        (ball) =>
            ball.matchCycle === currentCycle &&
            ball.innings === match.currentInnings &&
            ball.over === currentOver
    );

    const isLocked =
        match.status !== "live" ||
        alreadyPredicted ||
        isOverStarted ||
        currentOver >= 20;

    // Find the latest prediction whose over has just completed.
    const latestCompletedPrediction = [...predictions]
        .filter(
            (prediction) =>
                prediction.matchCycle === currentCycle &&
                prediction.innings === match.currentInnings &&
                prediction.over < currentOver
        )
        .sort((a, b) => b.over - a.over)[0];

    // Calculate the result directly from received ball events.
    const completedOverBalls = latestCompletedPrediction
        ? balls.filter(
            (ball) =>
                ball.matchCycle === latestCompletedPrediction.matchCycle &&
                ball.innings === latestCompletedPrediction.innings &&
                ball.over === latestCompletedPrediction.over
        )
        : [];

    const hasCompletedResult =
        Boolean(latestCompletedPrediction) &&
        completedOverBalls.length > 0;

    const actualRuns = hasCompletedResult
        ? completedOverBalls.reduce(
            (total, ball) => total + ball.totalRuns,
            0
        )
        : null;

    const points = hasCompletedResult
        ? calculatePoints(latestCompletedPrediction.bucket, actualRuns)
        : null;

    // Remove the success message once the result is available.
    useEffect(() => {
        if (hasCompletedResult) {
            setMessage("");
        }
    }, [hasCompletedResult, actualRuns]);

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
                err.response?.data?.message ||
                "Unable to submit prediction."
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
                    <p>Predict total runs scored in the upcoming over.</p>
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
                    <strong>
                        {currentOver < 20
                            ? currentOver + 1
                            : "Completed"}
                    </strong>
                </div>
            </div>

            {loading ? (
                <p>Loading predictions...</p>
            ) : (
                <>
                    {alreadyPredicted ? (
                        <div className="prediction-result">
                            <p>Your prediction for over {currentOver + 1}</p>

                            <h2>{currentPrediction.bucket} runs</h2>

                            <span>Waiting for over completion</span>
                        </div>
                    ) : isLocked ? (
                        <div className="prediction-locked">
                            {match.status !== "live"
                                ? "Predictions are unavailable for this match."
                                : currentOver >= 20
                                    ? "All overs are completed."
                                    : "This over has already started. Predictions are locked."}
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
                                disabled={submitting || isLocked}
                            >
                                {submitting
                                    ? "Submitting..."
                                    : "Submit Prediction"}
                            </button>
                        </form>
                    )}

                    {hasCompletedResult && (
                        <div className="prediction-result">
                            <h3>Latest Completed Over</h3>

                            <p>
                                Over {latestCompletedPrediction.over + 1}
                            </p>

                            <h2>{actualRuns} runs</h2>

                            <span>
                                Your prediction: {latestCompletedPrediction.bucket}
                                {" · "}
                                {points} points
                            </span>
                        </div>
                    )}
                </>
            )}

            {message && (
                <p className="prediction-success">{message}</p>
            )}

            {error && (
                <p className="prediction-error">{error}</p>
            )}
        </div>
    );
}

export default PredictionPanel;
