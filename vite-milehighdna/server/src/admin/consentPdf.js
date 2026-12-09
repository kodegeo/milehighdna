import PDFDocument from "pdfkit";

function acknowledgmentLines(template, signature) {
  const items = signature.role === "collector"
    ? [template.collectorAcknowledgment].filter(Boolean)
    : template.acknowledgments || [];
  return items.map((item) => {
    const mark = signature.acknowledgments?.[item.id] === true ? "[x]" : "[ ]";
    const review = item.pendingAttorneyReview ? " (pending attorney review)" : "";
    return `${mark} ${item.text}${review}`;
  });
}

export function renderConsentPdf({ template, text, textHash, signatures }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 54, size: "LETTER" });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(18).text("Mile High DNA Testing", { align: "center" });
    doc.moveDown(0.4);
    doc.fontSize(14).text(template.title || "Consent", { align: "center" });
    doc.moveDown();
    doc.fontSize(10).text(`Template ${template.id}, version ${template.version}`);
    doc.text(`Language: ${template.language}. Parties: ${template.partyMode}.`);
    if (template.sourceNote) {
      doc.moveDown(0.4);
      doc.fontSize(9).text(template.sourceNote);
    }

    (template.sections || []).forEach((section) => {
      doc.moveDown();
      doc.fontSize(12).text(section.title);
      doc.fontSize(11).text(section.body);
    });

    signatures.forEach((signature, index) => {
      doc.addPage();
      doc.fontSize(13).text(`Signer ${index + 1}: ${signature.role}`);
      doc.moveDown(0.4);
      doc.fontSize(11);
      doc.text(`Printed name: ${signature.printedName}`);
      doc.text(`Date of birth: ${signature.dateOfBirth || "—"}`);
      doc.text(`Biological sex: ${signature.biologicalSex || "—"}`);
      acknowledgmentLines(template, signature).forEach((line) => {
        doc.moveDown(0.3);
        doc.text(line);
      });
      doc.moveDown();
      const base64 = String(signature.signaturePng || "").replace(/^data:image\/png;base64,/, "");
      try {
        doc.image(Buffer.from(base64, "base64"), { fit: [260, 110] });
      } catch {
        doc.text("Signature image could not be embedded.");
      }
    });

    doc.addPage();
    doc.fontSize(12).text("SHA-256 of the rendered text");
    doc.moveDown(0.3);
    doc.font("Courier").fontSize(9).text(textHash);
    doc.moveDown();
    doc.font("Helvetica").fontSize(9).text("Canonical text");
    doc.moveDown(0.3);
    doc.font("Courier").fontSize(8).text(text);
    doc.end();
  });
}
