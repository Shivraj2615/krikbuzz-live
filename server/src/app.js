import express from "express";
import cors from "cors";

import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import askMatchRoutes from "./routes/askMatchRoutes.js";

import { protect, adminOnly } from "./middlewares/authMiddleware.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askMatchRoutes);

app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
    });
});

app.get("/api/test/profile", protect, (req, res) => {
    res.json({
        message: "Protected route accessed",
        user: req.user,
    });
});

app.get("/api/test/admin", protect, adminOnly, (req, res) => {
    res.json({
        message: "Welcome admin",
    });
});

export default app;