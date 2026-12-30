import { isUnder18 } from "./age.js";

export function templateUsable(template) {
  if (!template || template.placeholder || template.unavailable) return "template_unavailable";
  if (!template.id || !template.version || !Array.isArray(template.sections)) return "template_invalid";
  if (!Array.isArray(template.acknowledgments) || template.acknowledgments.length === 0) {
    return "template_invalid";
  }
  return null;
}

function requiredAcknowledgments(template, role) {
  if (role === "collector") {
    return template.collectorAcknowledgment ? [template.collectorAcknowledgment] : [];
  }
  return template.acknowledgments.filter((item) => item.required);
}

function acknowledgmentsComplete(template, role, acknowledgments) {
  return requiredAcknowledgments(template, role).every((item) => acknowledgments?.[item.id] === true);
}

export function validateConsentSubmission(template, signatures, now = new Date()) {
  const errors = [];
  const unusable = templateUsable(template);
  if (unusable) {
    errors.push(unusable);
    return errors;
  }
  if (!Array.isArray(signatures) || signatures.length === 0) {
    errors.push("signatures_required");
    return errors;
  }

  const collectors = signatures.filter((item) => item.role === "collector");
  const participants = signatures.filter((item) => item.role === "participant");
  if (collectors.length !== 1 || signatures[signatures.length - 1].role !== "collector") {
    errors.push("collector_must_sign_last");
  }
  if (template.partyMode === "single" && participants.length !== 1) {
    errors.push("single_party_one_participant");
  }
  if (template.partyMode === "multi" && participants.length < 1) {
    errors.push("participants_required");
  }

  signatures.forEach((signature, index) => {
    if (!signature.printedName || !String(signature.printedName).trim()) {
      errors.push(`name_required:${index}`);
    }
    const minor = signature.role === "participant" && isUnder18(signature.dateOfBirth, now) === true;
    const signed = String(signature.signaturePng || "").startsWith("data:image/png;base64,");
    if (!signed && !minor) errors.push(`signature_required:${index}`);
    if (!acknowledgmentsComplete(template, signature.role, signature.acknowledgments)) {
      errors.push(`acknowledgments_required:${index}`);
    }
    if (signature.role === "participant") {
      const age = isUnder18(signature.dateOfBirth, now);
      if (age === null) errors.push(`dob_required:${index}`);
      if (!signature.biologicalSex) errors.push(`sex_required:${index}`);
      if (age === true) {
        const subjectKey = signature.subjectKey || signature.participantId || signature.printedName;
        const guardian = signatures.find(
          (item) => item.role === "guardian" && item.forSubjectKey === subjectKey
        );
        const guardianSigned = String(guardian?.signaturePng || "").startsWith("data:image/png;base64,");
        if (!guardian || !guardianSigned) errors.push(`guardian_required:${index}`);
      }
    }
  });

  return errors;
}

export function renderConsentText(template, signatures, details = {}) {
  const lines = [
    `template: ${template.id}`,
    `version: ${template.version}`,
    `language: ${template.language}`,
    `party: ${template.partyMode}`,
    `title: ${template.title}`,
  ];
  if (details.testType) lines.push(`test type: ${details.testType}`);
  if (template.source) lines.push(`source: ${template.source}`);
  if (template.sourceNote) lines.push(`source_note: ${template.sourceNote}`);
  (template.sections || []).forEach((section) => {
    lines.push(`section ${section.id}: ${section.title}`);
    lines.push(section.body);
  });
  signatures.forEach((signature, index) => {
    lines.push(`signer ${index + 1} role: ${signature.role}`);
    lines.push(`signer ${index + 1} name: ${String(signature.printedName || "").trim()}`);
    lines.push(`signer ${index + 1} dob: ${signature.dateOfBirth || ""}`);
    lines.push(`signer ${index + 1} sex: ${signature.biologicalSex || ""}`);
    lines.push(`signer ${index + 1} email: ${signature.email || ""}`);
    lines.push(`signer ${index + 1} phone: ${signature.phone || ""}`);
    if (signature.relationship) lines.push(`signer ${index + 1} relationship: ${signature.relationship}`);
    const items = signature.role === "collector"
      ? [template.collectorAcknowledgment].filter(Boolean)
      : template.acknowledgments;
    items.forEach((item) => {
      const checked = signature.acknowledgments?.[item.id] === true;
      const review = item.pendingAttorneyReview ? " pending_attorney_review" : "";
      lines.push(`ack ${item.id}${review}: ${checked ? "yes" : "no"} ${item.text}`);
    });
    lines.push(`signer ${index + 1} signature: present`);
  });
  return lines.join("\n");
}
