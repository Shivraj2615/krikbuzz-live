import { WebSocketServer } from "ws";
import { URL } from "node:url";
import Match from "../models/Match.js";

import Ball from "../models/Ball.js";

let wss;

export function initializeWebSocketServer(httpServer) {
    wss = new WebSocketServer({
        server: httpServer,
        path: "/ws",
    });

    wss.on("connection", async (socket, request) => {
        try {
            const requestUrl = new URL(
                request.url,
                `http://${request.headers.host}`
            );

            const matchId = requestUrl.searchParams.get("matchId");
            const since = requestUrl.searchParams.get("since") ?? "0";

            // Validate query parameters
            if (!matchId || !/^\d+$/.test(since)) {
                socket.close(1008, "Invalid connection parameters");
                return;
            }

            const sinceSeq = Number(since);

            if (!Number.isSafeInteger(sinceSeq)) {
                socket.close(1008, "Invalid sequence number");
                return;
            }

            // Verify that the requested match exists
            const match = await Match.findOne({ matchKey: matchId }).lean();

            if (!match) {
                socket.close(1008, "Match not found");
                return;
            }

            const currentCycle = match.matchCycle;
            const latestSeq = match.lastSeq;

            // If the client's sequence is ahead of the server,
            // synchronize from the server's latest sequence.
            const effectiveSince = Math.min(sinceSeq, latestSeq);

            console.log(
                `WebSocket connected: match=${matchId}, since=${sinceSeq}`
            );

            // Save connection information for later broadcasting
            socket.matchId = matchId;

            socket.lastSentSeq = effectiveSince;
            socket.matchCycle = currentCycle;

            socket.replaying = true;
            socket.pendingEvents = [];


            try {
                console.log("Requested since:", sinceSeq);

                const historicalBalls = await Ball.find({
                    match: match._id,
                    matchCycle: currentCycle,
                    seq: { $gt: effectiveSince },
                })
                    .sort({ seq: 1 })
                    .lean();

                console.log(
                    "Replay range:",
                    historicalBalls[0]?.seq,
                    "to",
                    historicalBalls.at(-1)?.seq
                );

                console.log("Total replay balls:", historicalBalls.length);

                // Send missed events in sequence order
                for (const ball of historicalBalls) {
                    sendBall(socket, ball);
                }

                // Send events generated while replay was running
                socket.pendingEvents.sort((a, b) => a.seq - b.seq);

                for (const ball of socket.pendingEvents) {
                    sendBall(socket, ball);
                }

                socket.pendingEvents = [];
                socket.replaying = false;

            } catch (error) {
                console.error("Ball replay failed:", error);
                socket.close(1011, "Replay failed");
                return;
            }


            socket.send(
                JSON.stringify({
                    type: "connected",
                    matchId,
                    matchCycle: currentCycle,
                    requestedSince: sinceSeq,
                    since: effectiveSince,
                    latestSeq,
                    resynchronized: sinceSeq > latestSeq,
                })
            );

        } catch (error) {
            console.error("WebSocket connection error:", error);
            socket.close(1011, "Internal server error");
        }
    });

    console.log("WebSocket server initialized at /ws");

    return wss;
}



export function broadcastBall(matchId, ball) {
    if (!wss) return;

    for (const client of wss.clients) {
        if (
            client.readyState !== 1 ||
            client.matchId !== matchId
        ) {
            continue;
        }

        if (client.replaying) {
            client.pendingEvents.push(ball);
        } else {
            sendBall(client, ball);
        }
    }
}


export const broadcastChat = (matchId, chatMessage) => {
    if (!wss) return;

    wss.clients.forEach((socket) => {
        if (
            socket.readyState === 1 &&
            socket.matchId === matchId
        ) {
            socket.send(
                JSON.stringify({
                    type: "chat",
                    chat: chatMessage,
                })
            );
        }
    });
};

export const broadcastCommentary = (matchId, ball) => {
    if (!wss) return;

    wss.clients.forEach((socket) => {
        if (socket.readyState === 1 && socket.matchId === matchId) {
            socket.send(
                JSON.stringify({
                    type: "commentary_updated",
                    seq: ball.seq,
                    commentary: ball.commentary,
                })
            );
        }
    });
};

function sendBall(socket, ball) {
    // Ignore already delivered events
    if (ball.seq <= socket.lastSentSeq) {
        return;
    }

    if (socket.readyState !== 1) {
        return;
    }

    socket.send(
        JSON.stringify({
            type: "ball",
            ...ball,
        })
    );

    socket.lastSentSeq = ball.seq;
    socket.matchCycle = ball.matchCycle;
}


