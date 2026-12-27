# Krikbuzz Live 🏏

A real-time cricket match centre that brings live ball-by-ball updates,
match predictions, fan chat, and AI-powered match insights into one
platform.

## What it does

Krikbuzz Live lets fans follow a continuously simulated demo cricket
match, see the scoreboard and delivery feed update in real time, predict
runs for upcoming overs, compete on a leaderboard, chat with other fans,
and ask questions about the match.

The project also includes an admin-only control to manually generate a
delivery for the demo match.

## Features

### Live cricket experience

-   Live scoreboard with innings, runs, wickets, overs, and run rate.
-   Ball-by-ball feed with delivery details and AI-generated commentary
    when available.
-   Real-time updates through standard WebSockets.
-   Reconnection using the last received sequence number so clients can
    catch up on missed deliveries.
-   Continuous demo-match simulation, with innings and match-cycle
    progression.

### Predictions and leaderboard

-   Authenticated fans can predict an over's total runs using the
    buckets `0-5`, `6-10`, and `11+`.
-   Predictions are locked once the over has started.
-   One prediction is allowed per user, match cycle, innings, and over.
-   Completed-over predictions are scored: 10 points for an exact
    bucket, 3 for an adjacent bucket, and 0 otherwise.
-   Leaderboard ranks users by earned points.

### Fan chat and AI

-   Authenticated users can send match chat messages.
-   Chat messages are checked by AI moderation before being saved and
    broadcast.
-   Chat rate limiting is enforced by the backend.
-   AI match commentary is generated asynchronously so commentary does
    not block live scoring.
-   Fans can ask questions about the match through the Ask Match API.
    Answers are intended to be grounded in stored match data.

### Authentication and administration

-   JWT-based signup and login.
-   Role-based access for `fan` and `admin`.
-   Admin-only endpoint and UI for manually generating a demo-match
    delivery.

## Technology stack

  Area             Technology
  ---------------- ---------------------------
  Frontend         React, Vite, React Router
  Styling and UI   CSS, Lucide React
  Backend          Node.js, Express
  Database         MongoDB, Mongoose
  Live updates     WebSocket (`ws`)
  Authentication   JWT, bcrypt
  AI               Google Gemini and Groq
  API client       Axios

## Repository layout

The repository is organised into separate frontend and backend
applications:

``` text
krikbuzz-live/
├── client/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── pages/
│       ├── services/
│       └── styles/
├── server/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middlewares/
│       ├── models/
│       ├── routes/
│       ├── services/
│       ├── simulator/
│       ├── utils/
│       └── websocket/
├── README.md
└── ARCHITECTURE.md
```

Some files may be added as the project evolves; see the source
directories for the exact current structure.

## Getting started

### Prerequisites

-   Node.js and npm
-   A MongoDB database (local MongoDB or MongoDB Atlas)
-   API keys for the AI providers you want to enable

### 1. Clone the repository

``` bash
git clone https://github.com/Shivraj2615/krikbuzz-live
cd krikbuzz-live
```

### 2. Install dependencies

Install backend dependencies:

``` bash
cd server
npm install
```

Install frontend dependencies in a second terminal:

``` bash
cd client
npm install
```

### 3. Configure environment variables

Create the backend `.env` file using the project's `.env.example` as a
reference. Configure the MongoDB connection string, JWT secret, and AI
provider keys/model names.

Typical backend settings used by this project include:

``` env
PORT=5000
MONGODB_URI=<YOUR_MONGODB_CONNECTION_STRING>
JWT_SECRET=<YOUR_LONG_RANDOM_SECRET>

GEMINI_API_KEY=<YOUR_GEMINI_API_KEY>
GEMINI_COMMENTARY_MODEL=gemini-3.5-flash-lite

GROQ_API_KEY=<YOUR_GROQ_API_KEY>
GROQ_COMMENTARY_MODEL=openai/gpt-oss-120b
```

Configure the frontend environment file (for example, `client/.env`)
with the backend URLs:

``` env
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000/ws
```

### 4. Run the backend

``` bash
cd server
npm run dev
```

The backend connects to MongoDB, initializes the demo match if needed,
starts the simulator, and serves the HTTP API and WebSocket endpoint.

### 5. Run the frontend

``` bash
cd client
npm run dev
```

Open the local URL printed by Vite in your terminal.

> The exact npm scripts are defined in `client/package.json` and
> `server/package.json`.

## API overview

All HTTP endpoints are served under `/api`.

  -----------------------------------------------------------------------------------------------
  Method            Endpoint                           Purpose           Access
  ----------------- ---------------------------------- ----------------- ------------------------
  GET               `/health`                          Health check      Public

  POST              `/auth/signup`                     Create a fan      Public
                                                       account           

  POST              `/auth/login`                      Log in            Public

  GET               `/matches`                         List matches and  Public
                                                       current innings   
                                                       scores            

  GET               `/matches/:id/balls?since=<seq>`   Fetch balls after Public
                                                       a sequence number 

  GET               `/matches/:id/leaderboard`         Get the match     Public
                                                       leaderboard       

  POST              `/matches/:id/predictions`         Submit an over    Authenticated
                                                       prediction        

  GET               `/matches/:id/predictions/me`      Get the signed-in Authenticated
                                                       user's            
                                                       predictions       

  POST              `/matches/:id/chat`                Submit a          Authenticated
                                                       moderated chat    
                                                       message           

  POST              `/matches/:id/ask`                 Ask a question    As
                                                       about the match   implemented/configured

  POST              `/matches/:id/simulate`            Manually generate Admin
                                                       one delivery      
  -----------------------------------------------------------------------------------------------

The WebSocket endpoint is
`/ws?matchId=<match-id>&since=<last-sequence>`. Ball messages include a
monotonically increasing `seq` value. The client uses its latest
sequence number when reconnecting.

## AI capabilities

-   **Commentary:** the commentary worker sends structured delivery data
    to an AI provider and validates the returned commentary against the
    expected ball sequence. Commentary runs asynchronously; live scoring
    and delivery broadcasting do not wait for the model response.
-   **Provider fallback:** Gemini and Groq are configured as commentary
    providers. If a provider is unavailable or rate-limited, the worker
    can try the other provider. When both are unavailable, the
    application uses fallback commentary and retries later.
-   **Moderation:** chat moderation checks messages before they are
    persisted and broadcast. The API can reject violating content.
-   **Ask Match:** the intended design is to retrieve relevant facts
    from stored match data and use those facts to answer, rather than
    allowing the model to invent match statistics.

AI provider availability and rate limits depend on the configured
account and model. The application should remain usable when AI services
are unavailable.

## Security notes

-   Passwords are hashed before storage.
-   Protected API routes use JWT authentication.
-   Admin-only operations check the authenticated user's role on the
    backend.
-   Keep database credentials, JWT secrets, and AI API keys in
    environment variables.
-   The current chat rate limiter is in-memory; a multi-instance
    production deployment should use a shared store such as Redis.

## Current limitations and next steps

-   Add shared coordination for simulator execution and chat rate limits
    when running multiple backend instances.
-   Introduce Redis Pub/Sub for cross-instance WebSocket fanout.
-   Add stronger operational monitoring, automated tests, and production
    load testing.
-   Consider push notifications and offline/PWA support.

## Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the system design, event
flows, data model overview, AI integration, and scaling considerations.
