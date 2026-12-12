import {Request, Response} from "express";
import {listUsers} from "../repositories/users.repository";

export async function getUsers(req: Request, res: Response) {
    const users = await listUsers();
    return res.json(users);
}