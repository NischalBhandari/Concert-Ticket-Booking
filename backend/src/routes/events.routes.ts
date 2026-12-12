import {Router} from "express";
import {getEvents, getEventTiers} from "../controllers/events.controller";

const router = Router();

router.get("/:id/tiers", getEventTiers);
router.get("/", getEvents);


export default router;