import { pool } from "../db";

export interface EventDetails{
    id: number;
    name: string;
    description: string | null;
    start_time: Date;
    end_time: Date;
}

export async function listEvents(): Promise<EventDetails[]> {
    const { rows } = await pool.query("SELECT id, name, description, start_time, end_time FROM events ORDER BY start_time DESC");
    return rows;
};
