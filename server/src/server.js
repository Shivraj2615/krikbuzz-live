import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import connectDB from "./config/db.js";

import { initializeDemoMatch } from "./services/matchService.js";
import { startSimulator } from "./simulator/simulatorService.js";

import { createServer } from "node:http";
import { initializeWebSocketServer } from "./websocket/wsServer.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();

        await initializeDemoMatch();

        startSimulator();

        // app.listen(PORT, () => {
        //     console.log(`Krikbuzz server running on port ${PORT}`);
        // });

        const httpServer = createServer(app);

        initializeWebSocketServer(httpServer);

        httpServer.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
    }
};

startServer();