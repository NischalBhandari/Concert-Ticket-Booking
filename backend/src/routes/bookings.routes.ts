import {Router} from "express";
import { createBookings } from "../controllers/bookings.controller";

const router = Router();

router.post("/", createBookings);

export default router;