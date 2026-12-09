import express from "express";
import { exitKiosk, openKiosk, saveKioskDraft, setKioskLanguage, submitKiosk } from "../admin/kiosk.js";

const router = express.Router();

router.post("/open", openKiosk);
router.post("/language", setKioskLanguage);
router.post("/draft", saveKioskDraft);
router.post("/submit", submitKiosk);
router.post("/exit", exitKiosk);

export default router;
