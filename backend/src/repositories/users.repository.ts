import {pool} from "../db";


export interface UserDetails {
    id: number;
    name: string;
}


export async function listUsers(): Promise<UserDetails[]> {
    const { rows } = await pool.query("SELECT id, name FROM users ORDER BY name ASC");
    return rows;
}