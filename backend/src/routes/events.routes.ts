import {Router} from "express";
import {getEventTiers} from "../controllers/events.controller";

const router = Router();

router.get("/:id/tiers", getEventTiers);


export default router;