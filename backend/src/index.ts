import "dotenv/config";
import express from "express";
import cors from "cors";
import { pool } from "./db";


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


const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
