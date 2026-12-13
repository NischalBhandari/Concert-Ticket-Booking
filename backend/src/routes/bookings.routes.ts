import {Router} from "express";
import { createBookings, confirmBooking } from "../controllers/bookings.controller";

const router = Router();

router.post("/", createBookings);
router.post("/:id/confirm", confirmBooking);

export default router;