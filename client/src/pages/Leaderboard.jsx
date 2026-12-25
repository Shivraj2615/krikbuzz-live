
import { useEffect, useState } from "react";
import { Trophy, Medal, RefreshCw } from "lucide-react";
import { getLeaderboard } from "../services/predictionService";
import { useAuth } from "../context/AuthContext";

function Leaderboard() {
    const { user } = useAuth();

    const [players, setPlayers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadLeaderboard = async () => {
        try {
            const data = await getLeaderboard("demo");
            setPlayers(data.leaderboard || []);
            setError("");
        } catch (err) {
            console.error("Leaderboard error:", err);
            setError("Unable to load leaderboard.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadLeaderboard();

        const interval = setInterval(loadLeaderboard, 10000);

        return () => clearInterval(interval);
    }, []);

    const currentUserId = user?._id || user?.id;

    return (
        <div className="leaderboard-page">
            <div className="leaderboard-header">
                <div>
                    <span className="leaderboard-eyebrow">COMPETE & WIN</span>
                    <h1>
                        <Trophy size={28} />
                        Leaderboard
                    </h1>
                    <p>See who's leading the prediction challenge.</p>
                </div>

                <button
                    className="leaderboard-refresh"
                    onClick={loadLeaderboard}
                    disabled={loading}
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            {loading ? (
                <div className="leaderboard-message">
                    Loading leaderboard...
                </div>
            ) : error ? (
                <div className="leaderboard-message leaderboard-error">
                    {error}
                    <button onClick={loadLeaderboard}>Try again</button>
                </div>
            ) : players.length === 0 ? (
                <div className="leaderboard-empty">
                    <Trophy size={40} />
                    <h3>No rankings yet</h3>
                    <p>Submit predictions to appear on the leaderboard.</p>
                </div>
            ) : (
                <div className="leaderboard-card">
                    <div className="leaderboard-table-header">
                        <span>RANK</span>
                        <span>PLAYER</span>
                        <span>EXACT</span>
                        <span>POINTS</span>
                    </div>

                    {players.map((player) => {
                        const isCurrentUser =
                            currentUserId &&
                            String(player.userId) === String(currentUserId);

                        return (
                            <div
                                className={`leaderboard-row ${isCurrentUser ? "current-user-row" : ""
                                    }`}
                                key={player.userId}
                            >
                                <div className="leaderboard-rank">
                                    {player.rank === 1 ? (
                                        <Medal className="rank-gold" size={22} />
                                    ) : player.rank === 2 ? (
                                        <Medal className="rank-silver" size={22} />
                                    ) : player.rank === 3 ? (
                                        <Medal className="rank-bronze" size={22} />
                                    ) : (
                                        <span>{player.rank}</span>
                                    )}
                                </div>

                                <div className="leaderboard-player">
                                    <strong>{player.name}</strong>
                                    {isCurrentUser && (
                                        <span className="you-label">YOU</span>
                                    )}
                                </div>

                                <div className="leaderboard-exact">
                                    {player.correctPredictions}
                                </div>

                                <div className="leaderboard-points">
                                    {player.points} pts
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <p className="leaderboard-note">
                Rankings are updated automatically every 10 seconds.
            </p>
        </div>
    );
}

export default Leaderboard;
