
import { useEffect, useRef, useState } from "react";

import { getMatches, getMatchBalls } from "../services/matchService";

import Scoreboard from "../components/match/Scoreboard";
import BallFeed from "../components/match/BallFeed";
import ChatPanel from "../components/match/ChatPanel";
import PredictionPanel from "../components/predictions/PredictionPanel";
import AskMatch from "../components/match/AskMatch";

function MatchCentre() {
    const [match, setMatch] = useState(null);
    const [balls, setBalls] = useState([]);
    const [chatMessages, setChatMessages] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [lastSeq, setLastSeq] = useState(null);
    const [isMatchReady, setIsMatchReady] = useState(false);

    const [connectionStatus, setConnectionStatus] = useState("connecting");
    const [activeTab, setActiveTab] = useState("live");

    const lastSeqRef = useRef(0);
    const matchRef = useRef(null);
    const matchCycleRef = useRef(1);
    const socketRef = useRef(null);

    // Keep the latest match available to WebSocket handlers.
    useEffect(() => {
        matchRef.current = match;
    }, [match]);

    // Add a chat message while preventing duplicates.
    const addChatMessage = (message) => {
        setChatMessages((previousMessages) => {
            if (previousMessages.some((item) => item.id === message.id)) {
                return previousMessages;
            }

            return [...previousMessages, message].slice(-100);
        });
    };

    // Called after the chat API successfully saves a message.
    const handleSendMessage = (message) => {
        addChatMessage(message);
    };

    // Load initial match and recent ball data.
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

                // Initialize the current match cycle.
                matchCycleRef.current = demoMatch.matchCycle || 1;

                const ballsData = await getMatchBalls(
                    demoMatch.id,
                    Math.max(0, demoMatch.lastSeq - 12)
                );

                const recentBalls = [...ballsData.balls]
                    .sort((a, b) => b.seq - a.seq);

                setBalls(recentBalls);

                lastSeqRef.current = ballsData.latestSeq;
                setLastSeq(ballsData.latestSeq);

                // Use the cycle returned by the ball-history API.
                matchCycleRef.current =
                    ballsData.matchCycle || demoMatch.matchCycle || 1;

                // Allow the WebSocket effect to connect.
                setIsMatchReady(true);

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

    // WebSocket connection for live balls and chat.
    // This effect does not depend on lastSeq, so new balls
    // will not cause unnecessary reconnections.
    useEffect(() => {
        if (!match || !isMatchReady) return;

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

                    // Handle connection confirmation and resynchronization.
                    if (data.type === "connected") {
                        console.log("WebSocket connection confirmed:", data);

                        if (data.resynchronized) {
                            console.log(
                                "Sequence mismatch. Reloading current-cycle data."
                            );

                            try {
                                const matchesData = await getMatches();

                                const matches = Array.isArray(matchesData)
                                    ? matchesData
                                    : matchesData.matches || [];

                                const updatedMatch = matches.find(
                                    (item) => item.id === match.id
                                );

                                if (updatedMatch) {
                                    const ballsData = await getMatchBalls(
                                        match.id,
                                        Math.max(0, updatedMatch.lastSeq - 12)
                                    );

                                    setMatch(updatedMatch);

                                    setBalls(
                                        [...ballsData.balls].sort(
                                            (a, b) => b.seq - a.seq
                                        )
                                    );

                                    lastSeqRef.current = ballsData.latestSeq;
                                    setLastSeq(ballsData.latestSeq);

                                    matchCycleRef.current =
                                        ballsData.matchCycle ||
                                        updatedMatch.matchCycle ||
                                        1;
                                }
                            } catch (err) {
                                console.error(
                                    "Resynchronization failed:",
                                    err
                                );
                            }
                        }

                        return;
                    }

                    // Handle incoming chat messages.
                    if (data.type === "chat") {
                        addChatMessage(data.chat);
                        return;
                    }

                    // Handle delayed AI commentary updates.
                    if (data.type === "commentary_updated") {
                        setBalls((previousBalls) =>
                            previousBalls.map((ball) =>
                                ball.seq === data.seq
                                    ? {
                                        ...ball,
                                        commentary: data.commentary
                                    }
                                    : ball
                            )
                        );

                        return;
                    }

                    // Ignore unknown messages.
                    if (data.type !== "ball") return;

                    // Handle live ball events.
                    const ball = data;

                    // Prevent duplicate ball processing.
                    if (ball.seq <= lastSeqRef.current) return;

                    lastSeqRef.current = ball.seq;
                    setLastSeq(ball.seq);

                    const incomingCycle =
                        ball.matchCycle ?? matchCycleRef.current;

                    // Detect whether a new match cycle has started.
                    if (incomingCycle !== matchCycleRef.current) {
                        console.log(
                            `New match cycle detected: ${incomingCycle}`
                        );

                        matchCycleRef.current = incomingCycle;

                        // Clear balls from the previous cycle.
                        setBalls([ball]);

                        // Refresh match information because scores have reset.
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
                            console.error(
                                "New cycle refresh error:",
                                err
                            );
                        }

                        return;
                    }

                    // Add the new ball to the feed.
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
                                    runRate
                                };
                            }
                        );

                        return {
                            ...previousMatch,
                            lastSeq: ball.seq,
                            innings: updatedInnings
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
    }, [match?.id, isMatchReady]);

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
            {/* Match heading */}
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

            {/* Match navigation tabs */}
            <div
                className="match-tabs"
                role="tablist"
                aria-label="Match sections"
            >
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "live"}
                    aria-controls="live-panel"
                    className={`match-tab ${activeTab === "live" ? "active" : ""}`}
                    onClick={() => setActiveTab("live")}
                >
                    Live
                </button>

                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "chat"}
                    aria-controls="chat-panel"
                    className={`match-tab ${activeTab === "chat" ? "active" : ""}`}
                    onClick={() => setActiveTab("chat")}
                >
                    Chat
                </button>

                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "ai"}
                    aria-controls="ai-panel"
                    className={`match-tab ${activeTab === "ai" ? "active" : ""}`}
                    onClick={() => setActiveTab("ai")}
                >
                    Ask AI
                </button>
            </div>

            {/* Live tab */}
            {activeTab === "live" && (
                <div
                    id="live-panel"
                    role="tabpanel"
                    className="live-tab-content"
                >
                    <Scoreboard match={match} />

                    <PredictionPanel match={match} balls={balls} />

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
                                    <span>Match cycle</span>
                                    <strong>{match.matchCycle}</strong>
                                </div>

                                <div className="info-row">
                                    <span>Latest sequence</span>
                                    <strong>{lastSeq ?? 0}</strong>
                                </div>
                            </div>
                        </aside>
                    </div>
                </div>
            )}

            {/* Chat tab */}
            {activeTab === "chat" && (
                <div
                    id="chat-panel"
                    role="tabpanel"
                    className="tab-panel"
                >
                    <ChatPanel
                        messages={chatMessages}
                        onSendMessage={handleSendMessage}
                    />
                </div>
            )}

            {/* Ask AI tab */}
            {activeTab === "ai" && (
                <div
                    id="ai-panel"
                    role="tabpanel"
                    className="tab-panel"
                >
                    <AskMatch matchId="demo" />
                </div>
            )}
        </div>
    );
}

export default MatchCentre;
