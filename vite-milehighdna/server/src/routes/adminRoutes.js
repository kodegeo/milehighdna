import express from "express";
import multer from "multer";
import { requireAdmin } from "../admin/requireAdmin.js";
import { createCustomer, getCustomer, listCustomers, updateCustomer } from "../admin/customers.js";
import { createPayment } from "../admin/payments.js";
import {
  downloadDocument,
  replaceDocument,
  setDocumentVisibility,
  softDeleteDocument,
  uploadDocument,
} from "../admin/documents.js";
import { signConsent } from "../admin/consents.js";
import { pinStatus, setPin, startKioskSession } from "../admin/kiosk.js";
import { resendResult, sendResult } from "../admin/sends.js";
import { listEmailImports, reviewEmailImport } from "../admin/imports.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

function withFile(handler) {
  return (req, res, next) => {
    upload.single("file")(req, res, (error) => {
      if (error) return res.status(413).json({ error: "file_too_large" });
      return handler(req, res, next);
    });
  };
}

router.use(requireAdmin);

router.get("/me", (req, res) => {
  res.json({ ok: true, user_id: req.staffUser.id });
});

router.get("/customers", listCustomers);
router.post("/customers", createCustomer);
router.get("/customers/:id", getCustomer);
router.patch("/customers/:id", updateCustomer);
router.post("/customers/:id/payments", withFile(createPayment));

router.post("/documents", withFile(uploadDocument));
router.post("/documents/:id/download", downloadDocument);
router.post("/documents/:id/replace", withFile(replaceDocument));
router.post("/documents/:id/soft-delete", softDeleteDocument);
router.patch("/documents/:id/visibility", setDocumentVisibility);

router.post("/consents", signConsent);
router.get("/kiosk/pin", pinStatus);
router.post("/kiosk/pin", setPin);
router.post("/kiosk/sessions", startKioskSession);
router.post("/result-sends", sendResult);
router.post("/result-sends/resend", resendResult);

router.get("/email-imports", listEmailImports);
router.post("/email-imports/:id/review", reviewEmailImport);

export default router;
