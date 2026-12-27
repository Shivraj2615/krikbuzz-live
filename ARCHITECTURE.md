# Krikbuzz Live --- Architecture

This document describes the current application design and the main
runtime flows. It distinguishes implemented behaviour from planned
improvements.

## 1. System overview

Krikbuzz Live is a full-stack application with a React client, an
Express API, MongoDB persistence, a WebSocket endpoint, a continuously
running match simulator, and external AI providers.

``` mermaid
flowchart TB
    FAN[Fan browser] --> UI[React + Vite client]
    ADMIN[Admin browser] --> UI

    UI -->|HTTP /api| API[Express API]
    UI <-->|WebSocket /ws| WS[WebSocket server]

    API --> AUTH[JWT authentication and role checks]
    API --> MATCH[Match and ball controllers]
    API --> PRED[Prediction and leaderboard controllers]
    API --> CHAT[Chat and moderation controllers]
    API --> ASK[Ask Match service]

    SIM[Match simulator] --> DB[(MongoDB)]
    MATCH --> DB
    PRED --> DB
    CHAT --> DB
    ASK --> DB

    SIM -->|new ball event| WS
    WS -->|broadcast ball and chat events| UI

    SIM --> WORKER[Commentary worker]
    WORKER --> GEMINI[Google Gemini]
    WORKER --> GROQ[Groq]
    WORKER --> DB
    WORKER -->|commentary update| WS

    CHAT --> MOD[AI moderation]
    MOD --> GEMINI
    MOD --> GROQ
```

### Main components

  -----------------------------------------------------------------------
  Component                           Responsibility
  ----------------------------------- -----------------------------------
  React client                        Screens, authentication state,
                                      scoreboard, ball feed, predictions,
                                      leaderboard, chat, admin controls

  Express API                         HTTP endpoints, validation,
                                      authentication, authorization, and
                                      application services

  MongoDB                             Persistent users, matches, ball
                                      events, predictions, and chat
                                      messages

  WebSocket server                    Live event delivery to connected
                                      clients

  Simulator                           Generates demo deliveries and
                                      updates innings scores

  Commentary worker                   Generates and attaches AI
                                      commentary asynchronously

  Moderation service                  Evaluates chat content before it is
                                      stored and broadcast

  Ask Match service                   Answers questions using match
                                      information retrieved from the
                                      application
  -----------------------------------------------------------------------

## 2. Backend organisation

The backend is divided by responsibility:

-   `config/` --- database configuration.
-   `models/` --- Mongoose schemas and indexes.
-   `routes/` --- HTTP route definitions.
-   `controllers/` --- request handling and response formatting.
-   `middlewares/` --- JWT authentication, role checks, and chat rate
    limiting.
-   `services/` --- scoring, match, prediction, AI, and other
    application logic.
-   `simulator/` --- delivery generation and the automatic simulation
    loop.
-   `websocket/` --- WebSocket server and event broadcasting.
-   `utils/` --- shared validation and utility functions.

The HTTP server and WebSocket server share the same Node HTTP server.
This allows the REST API and `/ws` endpoint to run on the same backend
process and port.

## 3. Data model overview

The main persisted entities are:

### User

-   Name and email.
-   Hashed password (the password field is excluded from normal
    queries).
-   Role: `fan` or `admin`.
-   Timestamps.

### Match

-   Public match key, such as `demo`.
-   Team A and Team B.
-   Match status and current innings.
-   Innings score records: batting team, bowling team, runs, wickets,
    and legal balls.
-   `lastSeq`, the latest globally assigned ball sequence.
-   `matchCycle`, identifying the current repeated demo-match cycle.

### Ball

-   Reference to the match and its `matchCycle`.
-   Monotonically increasing sequence number.
-   Innings and over number (over is stored zero-based).
-   Batsman runs, extras, total runs, extra type, legal-delivery flag,
    wicket information, and commentary.
-   Creation/update timestamps.

### Prediction

-   User, match, match cycle, innings, and over.
-   Predicted bucket and, after the over completes, actual runs and
    points.
-   A unique index prevents a user from submitting more than one
    prediction for the same match cycle, innings, and over.

### Chat

-   Match, user, message text, and timestamps.

The match cycle lets the demo match restart its innings while retaining
previous ball and prediction records. The global ball sequence is not
reset when a new cycle begins.

## 4. Live simulation and scoring flow

The simulator runs on the backend and attempts to generate one delivery
every three seconds.

``` mermaid
sequenceDiagram
    participant Timer as Simulator timer
    participant Sim as Simulator service
    participant DB as MongoDB
    participant WS as WebSocket server
    participant Client as Connected clients
    participant AI as Commentary worker

    Timer->>Sim: simulateBall()
    Sim->>DB: Load live match and current innings
    Sim->>Sim: Generate and validate delivery
    Sim->>Sim: Calculate updated score
    Sim->>DB: Save ball and update match in transaction
    DB-->>Sim: Transaction committed
    Sim->>WS: Broadcast ball event
    WS-->>Client: type=ball, seq=N
    Sim-->>AI: Queue commentary asynchronously
    AI->>DB: Save generated commentary
    AI->>WS: Broadcast commentary update
```

### Scoring rules

-   Total delivery runs are calculated from batsman runs plus extras.
-   Legal-ball count increases only for legal deliveries.
-   Overs are derived from legal balls, not the number of delivery
    events.
-   Wides and no-balls add runs but do not consume a legal ball.
-   Run rate is calculated from total runs divided by completed legal
    overs expressed as a fraction.
-   Innings completion currently checks the 10-wicket and 20-over
    limits.

**Known limitation:** the current simulator does not yet stop the second
innings immediately when the chasing team passes the first-innings
total. Target-based match completion and persistent winner/result
handling are planned improvements.

## 5. WebSocket delivery and reconnection

The client connects using:

``` text
/ws?matchId=demo&since=<last-sequence>
```

The server: 1. Validates the requested match and sequence number. 2.
Subscribes the connection to live events and starts buffering events
while replay is in progress. 3. Loads persisted balls with sequence
numbers greater than the requested sequence. 4. Sends historical events
in ascending sequence order. 5. Sends buffered live events, avoiding
duplicate sequence numbers. 6. Continues delivering live events.

The client tracks the last processed sequence number and reconnects
using that value. This supports catch-up after a temporary network
interruption or backend restart, as long as the relevant ball history
remains available.

The MongoDB ball records are the source of truth; WebSockets provide
low-latency delivery rather than being the only record of an event.

## 6. Predictions and leaderboard flow

1.  An authenticated fan selects a bucket for an upcoming over.
2.  The API verifies the match is live, the requested innings is
    current, the over has not started, and the user has not already
    predicted for that over and cycle.
3.  The prediction is stored in MongoDB.
4.  When the over completes, the simulator triggers prediction scoring.
5.  The scoring service sums the runs from all deliveries in that over,
    including extras.
6.  The predicted bucket is compared with the actual bucket: exact match
    earns 10 points, adjacent bucket earns 3, and all other predictions
    earn 0.
7.  The leaderboard aggregates scored predictions by user.

Prediction scoring runs after the match transaction commits, so a
scoring-service failure does not roll back the already committed
delivery.

## 7. Chat and moderation flow

1.  An authenticated user submits a message through the chat API.
2.  The backend validates the text and applies a per-user rate limit.
3.  The moderation service evaluates the message.
4.  Messages rejected by moderation are not saved or broadcast.
5.  Accepted messages are persisted and broadcast to connected match
    clients.

The current rate limiter uses in-process memory. It is suitable for a
single backend instance but is not shared between multiple instances or
across restarts.

## 8. AI integration

### Ball commentary

The commentary worker receives a persisted ball identifier and uses
structured delivery fields as model input. It validates the model
response against the expected sequence numbers before attaching
commentary to the corresponding ball.

Commentary is asynchronous: the simulator commits and broadcasts the
delivery without waiting for an AI response. If AI generation is
unavailable, fallback commentary is used so the ball feed remains
usable.

Gemini and Groq are configured as providers. The worker can fall back to
the other provider when one is unavailable or rate-limited. If both are
unavailable, it uses fallback commentary and retries after a cooldown.

### Chat moderation

The moderation service uses an AI model to assess submitted chat content
against the application's moderation policy. The API rejects violating
messages before persistence and broadcast. Provider failure is handled
separately from a moderation rejection so the application does not
silently treat an unmoderated message as approved.

### Ask Match

The Ask Match capability is designed to retrieve facts from the match
database and use those facts as the basis for an answer. Questions that
cannot be supported by available match data should be refused or
answered with an explicit lack of information, rather than answered with
invented statistics.

## 9. Authentication and authorization

-   Signup creates fan accounts.
-   Passwords are hashed using bcrypt.
-   Login issues a signed JWT.
-   Protected routes validate the bearer token.
-   Admin routes additionally check the authenticated user's role on the
    server.
-   The frontend conditionally displays admin navigation, but backend
    authorization remains the security boundary.

## 10. Scaling considerations

The current implementation is designed as a demonstrable single-backend
deployment. At larger scale, likely pressure points include:

-   **WebSocket connections and fanout:** many clients connected to one
    process consume memory and network bandwidth.
-   **Multiple backend instances:** a ball broadcast from one instance
    will not automatically reach clients connected to another instance.
-   **Database reads:** frequent polling and replay requests can
    increase MongoDB load.
-   **Simulator coordination:** multiple application instances must not
    independently generate duplicate simulator loops for the same match.
-   **Chat rate limiting:** in-memory limits are not shared across
    instances.
-   **AI provider quotas and latency:** model calls need bounded queues,
    timeouts, retry policies, and cost controls.

### Planned scale-out design

``` mermaid
flowchart TB
    LB[Load balancer] --> API1[Backend instance 1]
    LB --> API2[Backend instance 2]
    API1 <--> REDIS[(Redis Pub/Sub)]
    API2 <--> REDIS
    API1 --> DB[(MongoDB)]
    API2 --> DB
    SIM[Single coordinated simulator] --> DB
    SIM --> REDIS
    REDIS --> API1
    REDIS --> API2
```

Redis Pub/Sub can distribute live events across backend instances. A
shared rate-limit store and a distributed lock or dedicated simulator
worker would also be needed. MongoDB remains the durable source of
truth; Redis Pub/Sub is the distribution layer.

## 11. Current limitations and next improvements

1.  Implement target-based second-innings completion and persist match
    winner/result.
2.  Coordinate simulator execution so only one worker generates
    deliveries for a match.
3.  Add Redis Pub/Sub for multi-instance WebSocket fanout.
4.  Move chat rate limiting to a shared store for multi-instance
    deployments.
5.  Add automated integration tests for replay ordering, duplicate
    prevention, prediction locking, and scoring.
6.  Add monitoring, structured logs, and load testing.
7.  Consider push notifications and offline/PWA support.

------------------------------------------------------------------------

This document describes the implementation and known limitations at the
time of submission. Update it when the architecture or feature behaviour
changes.
