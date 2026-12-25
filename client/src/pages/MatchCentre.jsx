
import { useEffect, useRef, useState } from "react";

import { getMatches, getMatchBalls } from "../services/matchService";

import Scoreboard from "../components/match/Scoreboard";
import BallFeed from "../components/match/BallFeed";
import PredictionPanel from "../components/predictions/PredictionPanel";

function MatchCentre() {
    const [match, setMatch] = useState(null);
    const [balls, setBalls] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [lastSeq, setLastSeq] = useState(null);
    const [connectionStatus, setConnectionStatus] = useState("connecting");

    const lastSeqRef = useRef(0);
    const matchRef = useRef(null);
    const socketRef = useRef(null);

    // Keep the latest match available to WebSocket handlers.
    useEffect(() => {
        matchRef.current = match;
    }, [match]);

    // F3: Load initial match and recent ball data.
    useEffect(() => {
        const loadMatch = async () => {
            try {
                setLoading(true);
                setError("");

                const matchesData = await getMatches();

                const matches = Array.isArray(matchesData)
                    ? matchesData
                    : matchesData.matches || [];

                const demoMatch = matches.find(
                    (item) => item.id === "demo"
                );

                if (!demoMatch) {
                    throw new Error("Demo match not found.");
                }

                setMatch(demoMatch);

                const ballsData = await getMatchBalls(
                    demoMatch.id,
                    Math.max(0, demoMatch.lastSeq - 12)
                );

                const recentBalls = [...ballsData.balls]
                    .sort((a, b) => b.seq - a.seq);

                setBalls(recentBalls);

                // Remember the latest sequence received from the API.
                lastSeqRef.current = ballsData.latestSeq;
                setLastSeq(ballsData.latestSeq);
            } catch (err) {
                console.error("Match loading error:", err);

                setError(
                    err.response?.data?.message ||
                    err.message ||
                    "Unable to load match data."
                );
            } finally {
                setLoading(false);
            }
        };

        loadMatch();
    }, []);

    // F4: WebSocket connection and live updates.
    useEffect(() => {
        if (!match || lastSeq === null) return;

        let shouldReconnect = true;
        let reconnectTimer = null;

        const connectWebSocket = () => {
            const wsUrl =
                `${import.meta.env.VITE_WS_URL}` +
                `?matchId=${match.id}&since=${lastSeqRef.current}`;

            const ws = new WebSocket(wsUrl);

            socketRef.current = ws;

            ws.onopen = () => {
                console.log("WebSocket connected");
                setConnectionStatus("live");
            };

            ws.onmessage = async (event) => {
                try {
                    const data = JSON.parse(event.data);

                    // Ignore connection confirmation messages.
                    if (data.type !== "ball") return;

                    const ball = data;

                    // Prevent duplicate or outdated ball events.
                    if (ball.seq <= lastSeqRef.current) return;

                    // Update the latest processed sequence number.
                    lastSeqRef.current = ball.seq;

                    // Add the newest ball at the top of the feed.
                    setBalls((previousBalls) =>
                        [ball, ...previousBalls].slice(0, 30)
                    );

                    const currentMatch = matchRef.current;

                    // Handle innings transition.
                    if (ball.innings !== currentMatch?.currentInnings) {
                        try {
                            const matchesData = await getMatches();

                            const matches = Array.isArray(matchesData)
                                ? matchesData
                                : matchesData.matches || [];

                            const updatedMatch = matches.find(
                                (item) => item.id === match.id
                            );

                            if (updatedMatch) {
                                setMatch(updatedMatch);
                            }
                        } catch (err) {
                            console.error("Match refresh error:", err);
                        }

                        return;
                    }

                    // Update scoreboard locally.
                    setMatch((previousMatch) => {
                        if (!previousMatch) return previousMatch;

                        const updatedInnings = previousMatch.innings.map(
                            (innings) => {
                                if (innings.inningsNumber !== ball.innings) {
                                    return innings;
                                }

                                const runs = innings.runs + ball.totalRuns;

                                const wickets =
                                    innings.wickets + (ball.isWicket ? 1 : 0);

                                const legalBalls =
                                    innings.legalBalls +
                                    (ball.isLegalDelivery ? 1 : 0);

                                const overs =
                                    `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

                                const runRate =
                                    legalBalls > 0
                                        ? Number(
                                            (runs / (legalBalls / 6)).toFixed(2)
                                        )
                                        : 0;

                                return {
                                    ...innings,
                                    runs,
                                    wickets,
                                    legalBalls,
                                    overs,
                                    runRate,
                                };
                            }
                        );

                        return {
                            ...previousMatch,
                            lastSeq: ball.seq,
                            innings: updatedInnings,
                        };
                    });
                } catch (err) {
                    console.error("WebSocket message error:", err);
                }
            };

            ws.onclose = () => {
                if (!shouldReconnect) return;

                console.log("WebSocket disconnected. Reconnecting...");

                setConnectionStatus("reconnecting");

                reconnectTimer = setTimeout(() => {
                    connectWebSocket();
                }, 2000);
            };

            ws.onerror = (error) => {
                console.error("WebSocket error:", error);
                ws.close();
            };
        };

        connectWebSocket();

        return () => {
            shouldReconnect = false;

            if (reconnectTimer) {
                clearTimeout(reconnectTimer);
            }

            if (socketRef.current) {
                socketRef.current.close();
                socketRef.current = null;
            }
        };
    }, [match?.id, lastSeq]);

    // Loading state.
    if (loading) {
        return (
            <div className="page-state">
                <div className="spinner"></div>
                <p>Loading match centre...</p>
            </div>
        );
    }

    // Error state.
    if (error) {
        return (
            <div className="page-state">
                <h2>Unable to load match</h2>
                <p>{error}</p>

                <button onClick={() => window.location.reload()}>
                    Retry
                </button>
            </div>
        );
    }

    if (!match) {
        return (
            <div className="page-state">
                <h2>No match available</h2>
            </div>
        );
    }

    return (
        <div className="match-page">
            <div className="match-page-heading">
                <div>
                    <h1>Match Centre</h1>
                    <p>Follow every ball, live.</p>
                </div>

                <p className="connection-status">
                    <span
                        className={`connection-dot ${connectionStatus}`}
                    />

                    {connectionStatus === "live"
                        ? "Live connection"
                        : connectionStatus === "reconnecting"
                            ? "Reconnecting..."
                            : "Connecting..."}
                </p>
            </div>

            <Scoreboard match={match} />

            <PredictionPanel match={match} />

            <div className="match-content-grid">
                <div className="card">
                    <BallFeed balls={balls} />
                </div>

                <aside className="match-sidebar">
                    <div className="card">
                        <h3>Match Information</h3>

                        <div className="info-row">
                            <span>Teams</span>
                            <strong>
                                {match.teamA} vs {match.teamB}
                            </strong>
                        </div>

                        <div className="info-row">
                            <span>Status</span>
                            <strong>{match.status}</strong>
                        </div>

                        <div className="info-row">
                            <span>Format</span>
                            <strong>T20</strong>
                        </div>

                        <div className="info-row">
                            <span>Match ID</span>
                            <strong>{match.id}</strong>
                        </div>

                        <div className="info-row">
                            <span>Latest sequence</span>
                            <strong>{lastSeqRef.current}</strong>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
}

export default MatchCentre;
