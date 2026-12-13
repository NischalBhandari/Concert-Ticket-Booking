import "dotenv/config";
import express from "express";
import cors from "cors";
import { pool } from "./db";
import eventsRouter from "./routes/events.routes";
import userRouter from "./routes/users.routes";
import bookingsRouter from "./routes/bookings.routes";
import { startSweeper } from "./jobs/sweeper";


const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", async (_req, res) => {
    try{
        await pool.query("SELECT 1");
        res.json({ok: true});
    } catch (error) {
        res.status(500).json({ok: false, error: "Database connection failed."});
    }
});

app.use("/events",eventsRouter);
app.use("/users", userRouter);
app.use('/bookings', bookingsRouter);
// 404 for all other routes
app.use((_req, res) => res.status(404).json({ error: "not found" }));


const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
startSweeper()
