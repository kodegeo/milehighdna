import React, { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import SignatureCanvas from "react-signature-canvas";
import AdminShell from "../AdminShell";
import { adminFetch } from "../adminApi";
import { formCatalog } from "../formCatalog";
import { isUnder18 } from "../logic/age";
import { validateConsentSubmission } from "../logic/consent";
import { consentTemplateId } from "../logic/customerForm";
import { useAdminPath } from "../useAdminPath";

function blankParticipant(person) {
  return {
    role: "participant",
    participantId: person?.id || null,
    subjectKey: person?.id ? String(person.id) : `local-${Math.random().toString(36).slice(2, 8)}`,
    printedName: person ? `${person.first_name || ""} ${person.last_name || ""}`.trim() : "",
    dateOfBirth: person?.date_of_birth || "",
    biologicalSex: "",
    acknowledgments: {},
    signaturePng: "",
    guardian: null,
  };
}

export default function ConsentSigningPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const voidConsentId = searchParams.get("void");
  const { base, t } = useAdminPath();
  const padRef = useRef(null);
  const [participants, setParticipants] = useState([]);
  const [participantCount, setParticipantCount] = useState(1);
  const [templateId, setTemplateId] = useState("standard-en");
  const [selected, setSelected] = useState([]);
  const [phase, setPhase] = useState("setup");
  const [signers, setSigners] = useState([]);
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState("read");
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  const template = formCatalog[templateId];

  useEffect(() => {
    adminFetch(`/customers/${id}`)
      .then((payload) => {
        const count = Number(payload.customer?.participant_count) || 1;
        setParticipantCount(count);
        setParticipants(payload.participants || []);
        setTemplateId(consentTemplateId(count, payload.customer?.preferred_language));
      })
      .catch((err) => setError(err.code || t.failed));
  }, [id]);

  const current = signers[index];
  const minor = current?.role === "participant" && isUnder18(current.dateOfBirth) === true;

  const updateCurrent = (patch) => {
    setSigners((rows) => rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  };

  const blockCount = template.partyMode === "single" ? 1 : Math.min(10, Math.max(1, participantCount));
  const templateChoices = t.templates.filter(([value]) => (
    participantCount > 1 ? value.startsWith("children-") : value.startsWith("standard-")
  ));

  const begin = () => {
    if (template.unavailable) return;
    const chosen = participants.filter((person) => selected.includes(String(person.id)));
    const source = chosen.length ? chosen : participants;
    const people = Array.from({ length: blockCount }, (_, slot) => blankParticipant(source[slot]));
    setSigners(people);
    setIndex(0);
    setStep("read");
    setPhase("sign");
  };

  const captureSignature = () => {
    const pad = padRef.current;
    if (!pad || pad.isEmpty()) {
      setError("signature_required");
      return null;
    }
    return pad.getTrimmedCanvas().toDataURL("image/png");
  };

  const goNext = () => {
    setError("");
    if (step === "read") {
      setStep("acks");
      return;
    }
    if (step === "acks") {
      const missing = (current.role === "collector" ? [template.collectorAcknowledgment] : template.acknowledgments)
        .filter((item) => item?.required && current.acknowledgments?.[item.id] !== true);
      if (missing.length) {
        setError("acknowledgments_required");
        return;
      }
      setStep(current.role === "collector" ? "sign" : "details");
      return;
    }
    if (step === "details") {
      if (!current.printedName.trim() || !current.dateOfBirth || !current.biologicalSex) {
        setError("details_required");
        return;
      }
      if (current.role === "participant" && isUnder18(current.dateOfBirth) && !current.guardian) {
        updateCurrent({
          guardian: {
            role: "guardian",
            forSubjectKey: current.subjectKey,
            printedName: "",
            acknowledgments: {},
            signaturePng: "",
          },
        });
        setStep("guardian-acks");
        return;
      }
      setStep("sign");
      return;
    }
    if (step === "guardian-acks") {
      const missing = template.acknowledgments.filter((item) => item.required && current.guardian?.acknowledgments?.[item.id] !== true);
      if (missing.length) {
        setError("acknowledgments_required");
        return;
      }
      setStep("guardian-details");
      return;
    }
    if (step === "guardian-details") {
      if (!current.guardian?.printedName?.trim()) {
        setError("details_required");
        return;
      }
      setStep("guardian-sign");
      return;
    }
    if (step === "sign" || step === "guardian-sign") {
      const image = captureSignature();
      if (!image) return;
      if (step === "guardian-sign") {
        updateCurrent({ guardian: { ...current.guardian, signaturePng: image } });
        padRef.current.clear();
        setStep("sign");
        return;
      }
      const nextSigners = signers.map((row, rowIndex) => (
        rowIndex === index ? { ...row, signaturePng: image } : row
      ));
      padRef.current.clear();
      if (index < signers.length - 1) {
        setSigners(nextSigners);
        setIndex(index + 1);
        setStep("read");
        return;
      }
      const collector = {
        role: "collector",
        printedName: "",
        acknowledgments: {},
        signaturePng: "",
        subjectKey: "collector",
      };
      setSigners([...nextSigners, collector]);
      setIndex(nextSigners.length);
      setStep("acks");
    }
  };

  const submit = async () => {
    const image = captureSignature();
    if (!image) return;
    const withCollector = signers.map((row, rowIndex) => (
      rowIndex === index ? { ...row, signaturePng: image } : row
    ));
    const signatures = [];
    withCollector.forEach((signer) => {
      if (signer.role !== "participant") return;
      signatures.push({
        role: "participant",
        participantId: signer.participantId,
        subjectKey: signer.subjectKey,
        printedName: signer.printedName,
        dateOfBirth: signer.dateOfBirth,
        biologicalSex: signer.biologicalSex,
        acknowledgments: signer.acknowledgments,
        signaturePng: signer.signaturePng,
      });
      if (signer.guardian) {
        signatures.push({
          role: "guardian",
          forSubjectKey: signer.subjectKey,
          printedName: signer.guardian.printedName,
          acknowledgments: signer.guardian.acknowledgments,
          signaturePng: signer.guardian.signaturePng,
        });
      }
    });
    const collector = withCollector[withCollector.length - 1];
    signatures.push({
      role: "collector",
      printedName: collector.printedName,
      acknowledgments: collector.acknowledgments,
      signaturePng: image,
    });

    const problems = validateConsentSubmission(template, signatures);
    if (problems.length) {
      setError(problems[0]);
      return;
    }

    try {
      const saved = await adminFetch("/consents", {
        method: "POST",
        body: JSON.stringify({
          customer_id: id,
          template_id: template.id,
          signatures,
          void_consent_id: voidConsentId,
        }),
      });
      setDone(saved);
      setPhase("done");
    } catch (err) {
      setError(err.code || t.failed);
    }
  };

  const acknowledgments = current?.role === "collector"
    ? [template.collectorAcknowledgment].filter(Boolean)
    : template.acknowledgments;

  return (
    <AdminShell>
      <Link to={`${base}/customers/${id}`} className="text-sm text-blue-700">{t.back}</Link>
      <h1 className="text-2xl font-semibold mt-2 mb-4">{t.startConsent}</h1>
      {error && <p className="text-red-700 mb-3">{error}</p>}

      {phase === "setup" && (
        <div className="bg-white rounded shadow p-4 space-y-4">
          <label className="block text-sm">
            {t.template}
            <select value={templateId} onChange={(event) => setTemplateId(event.target.value)} className="mt-1 w-full border rounded px-3 py-3 text-base">
              {templateChoices.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <span className="block text-sm text-slate-500 mt-1">{t.participantCount}: {participantCount}</span>
          </label>
          {template.unavailable && <p className="bg-amber-50 border border-amber-200 p-3 rounded">{t.placeholder}</p>}
          {template.pendingAttorneyReview && <p className="text-amber-800 text-sm">{t.pendingReview}</p>}
          <fieldset>
            <legend className="text-sm font-medium mb-2">{t.participants}</legend>
            {participants.map((person) => (
              <label key={person.id} className="flex items-center gap-3 py-2 text-base">
                <input
                  type="checkbox"
                  className="w-6 h-6"
                  checked={selected.includes(String(person.id))}
                  onChange={(event) => {
                    const key = String(person.id);
                    setSelected((currentIds) => (
                      event.target.checked ? [...currentIds, key] : currentIds.filter((item) => item !== key)
                    ));
                  }}
                />
                {person.first_name} {person.last_name}
              </label>
            ))}
          </fieldset>
          <button type="button" disabled={template.unavailable} className="bg-blue-700 text-white px-5 py-3 rounded text-lg disabled:opacity-40" onClick={() => setPhase("handoff")}>
            {t.handoff}
          </button>
        </div>
      )}

      {phase === "handoff" && (
        <div className="bg-white rounded shadow p-6">
          <h2 className="text-xl font-semibold">{t.handoff}</h2>
          <p className="mt-2 text-lg">{t.handoffBody}</p>
          <button type="button" className="mt-6 bg-blue-700 text-white px-5 py-4 rounded text-lg" onClick={begin}>{t.startSigning}</button>
        </div>
      )}

      {phase === "sign" && current && (
        <div className="bg-white rounded shadow p-4 md:p-6">
          <p className="text-sm text-slate-500 mb-2">{template.title} · v{template.version}</p>
          {step === "read" && (
            <div className="space-y-4">
              {template.sections.map((section) => (
                <section key={section.id}>
                  <h2 className="text-xl font-semibold">{section.title}</h2>
                  <p className="text-lg leading-relaxed mt-2">{section.body}</p>
                </section>
              ))}
              {template.sourceNote && <p className="text-sm text-amber-800">{template.sourceNote}</p>}
            </div>
          )}

          {(step === "acks" || step === "guardian-acks") && (
            <div className="space-y-4">
              {step === "guardian-acks" && <h2 className="text-xl font-semibold">{t.guardian}</h2>}
              {(step === "guardian-acks" ? template.acknowledgments : acknowledgments).map((item) => {
                const bag = step === "guardian-acks" ? current.guardian?.acknowledgments || {} : current.acknowledgments || {};
                return (
                  <label key={item.id} className="flex items-start gap-3 text-lg">
                    <input
                      type="checkbox"
                      className="w-7 h-7 mt-1"
                      checked={bag[item.id] === true}
                      onChange={(event) => {
                        const next = { ...bag, [item.id]: event.target.checked };
                        if (step === "guardian-acks") updateCurrent({ guardian: { ...current.guardian, acknowledgments: next } });
                        else updateCurrent({ acknowledgments: next });
                      }}
                    />
                    <span>
                      {item.text}
                      {item.pendingAttorneyReview && <em className="block text-sm text-amber-800">{t.pendingReview}</em>}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {step === "details" && (
            <div className="space-y-3">
              <Field label={t.printedName} value={current.printedName} onChange={(value) => updateCurrent({ printedName: value })} />
              <label className="block text-lg">{t.dob}
                <input type="date" value={current.dateOfBirth || ""} onChange={(event) => updateCurrent({ dateOfBirth: event.target.value })} className="mt-1 w-full border rounded px-3 py-3" />
              </label>
              <label className="block text-lg">{t.sex}
                <select value={current.biologicalSex} onChange={(event) => updateCurrent({ biologicalSex: event.target.value })} className="mt-1 w-full border rounded px-3 py-3">
                  <option value="" />
                  {t.sexOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              {minor && <p className="bg-amber-50 p-3 rounded">{t.guardianBody}</p>}
            </div>
          )}

          {step === "guardian-details" && (
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">{t.guardian}</h2>
              <p>{t.guardianBody}</p>
              <Field
                label={t.printedName}
                value={current.guardian?.printedName || ""}
                onChange={(value) => updateCurrent({ guardian: { ...current.guardian, printedName: value } })}
              />
            </div>
          )}

          {(step === "sign" || step === "guardian-sign") && (
            <div>
              <h2 className="text-xl font-semibold mb-2">{step === "guardian-sign" ? t.guardian : current.role === "collector" ? t.collector : t.yourSignature}</h2>
              {current.role === "collector" && (
                <Field label={t.printedName} value={current.printedName} onChange={(value) => updateCurrent({ printedName: value })} />
              )}
              <div className="border rounded mt-3 touch-none bg-white">
                <SignatureCanvas
                  ref={padRef}
                  penColor="black"
                  canvasProps={{ width: 720, height: 220, className: "w-full h-56" }}
                />
              </div>
              <button type="button" className="mt-2 text-sm underline" onClick={() => padRef.current?.clear()}>{t.clear}</button>
            </div>
          )}

          <button
            type="button"
            className="mt-6 bg-blue-700 text-white px-5 py-4 rounded text-lg w-full"
            onClick={current.role === "collector" && step === "sign" ? submit : goNext}
          >
            {current.role === "collector" && step === "sign" ? t.submit : t.next}
          </button>
        </div>
      )}

      {phase === "done" && (
        <div className="bg-white rounded shadow p-6">
          <h2 className="text-xl font-semibold">{t.returnDevice}</h2>
          <p className="mt-2">{t.saved} {done?.text_sha256}</p>
          <Link to={`${base}/customers/${id}`} className="inline-block mt-4 bg-blue-700 text-white px-4 py-3 rounded">{t.back}</Link>
        </div>
      )}
    </AdminShell>
  );
}

function Field({ label, value, onChange }) {
  return (
    <label className="block text-lg">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full border rounded px-3 py-3" />
    </label>
  );
}
