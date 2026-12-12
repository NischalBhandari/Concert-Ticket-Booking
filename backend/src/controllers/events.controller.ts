import {Request, Response} from "express";

import {getTiersWithAvailability} from "../repositories/tiers.repository";

export async function getEventTiers(req: Request, res: Response) {
    const eventId = Number(req.params.id);
    if(!Number.isInteger(eventId)) {
        return res.status(400).json({ok: false, error: "Invalid event ID."});
    }
    const tiers = await getTiersWithAvailability(eventId);
    return res.json(tiers);
}