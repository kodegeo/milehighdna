import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import SignatureCanvas from "react-signature-canvas";
import { denverDateParts, isUnder18 } from "../logic/age";
import { validateConsentSubmission } from "../logic/consent";
import {
  FORM_IDLE_MS,
  THANK_YOU_MS,
  WELCOME_IDLE_MS,
  acksComplete,
  buildKioskSteps,
  daysInMonth,
  dobFromParts,
  kioskChrome,
  monthChoices,
  stripSignatures,
  thankYouCopy,
  withGuardianSteps,
  withoutGuardianSteps,
} from "../logic/kioskFlow";
import { endCustomerScreen, kioskFetch } from "./kioskApi";

const control = "min-h-11 min-w-11 rounded-lg px-4 py-3 text-lg";

function blankPerson(prefill) {
  const dob = String(prefill?.dateOfBirth || "").slice(0, 10);
  const [year, month, day] = /^\d{4}-\d{2}-\d{2}$/.test(dob) ? dob.split("-") : ["", "", ""];
  return {
    printedName: prefill?.printedName || "",
    year,
    month,
    day,
    biologicalSex: "",
    email: "",
    phone: "",
    acknowledgments: {},
    signaturePng: "",
    guardianName: "",
    guardianRelationship: "",
    guardianEmail: "",
    guardianPhone: "",
    guardianAcks: {},
    guardianSignature: "",
  };
}

function signaturesFrom(people, collector, testType) {
  const rows = [];
  people.forEach((person, index) => {
    const subjectKey = `person-${index + 1}`;
    const dateOfBirth = dobFromParts(person.year, person.month, person.day);
    rows.push({
      role: "participant",
      subjectKey,
      printedName: person.printedName.trim(),
      dateOfBirth,
      biologicalSex: person.biologicalSex,
      email: String(person.email || "").trim(),
      phone: String(person.phone || "").trim(),
      testType,
      acknowledgments: person.acknowledgments,
      signaturePng: person.signaturePng,
    });
    if (isUnder18(dateOfBirth) === true) {
      rows.push({
        role: "guardian",
        forSubjectKey: subjectKey,
        printedName: person.guardianName.trim(),
        relationship: String(person.guardianRelationship || "").trim(),
        email: String(person.guardianEmail || "").trim(),
        phone: String(person.guardianPhone || "").trim(),
        testType,
        acknowledgments: person.guardianAcks,
        signaturePng: person.guardianSignature,
      });
    }
  });
  rows.push({
    role: "collector",
    printedName: collector.printedName.trim(),
    testType,
    acknowledgments: collector.acknowledgments,
    signaturePng: collector.signaturePng,
  });
  return rows;
}

export default function KioskFlow() {
  const navigate = useNavigate();
  const padRef = useRef(null);
  const [language, setLanguage] = useState("en");
  const [template, setTemplate] = useState(null);
  const [people, setPeople] = useState([]);
  const [collector, setCollector] = useState({ printedName: "", acknowledgments: {}, signaturePng: "" });
  const [steps, setSteps] = useState([{ id: "welcome", kind: "welcome" }]);
  const [cursor, setCursor] = useState(0);
  const [finished, setFinished] = useState(false);
  const [ink, setInk] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [testType, setTestType] = useState("");
  const [testTypeOther, setTestTypeOther] = useState("");
  const copy = kioskChrome(language);
  const step = steps[cursor] || steps[0];

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.overscrollBehavior;
    root.style.overscrollBehavior = "none";
    return () => {
      root.style.overscrollBehavior = previous;
    };
  }, []);

  useEffect(() => {
    if (!sessionStorage.getItem("kioskToken")) {
      setMessage("handoff");
      return undefined;
    }
    let gone = false;
    const timer = window.setTimeout(() => {
      if (!gone) setMessage("handoff");
    }, 15000);
    kioskFetch("/open", {})
      .then((payload) => {
        if (gone) return;
        setMessage("");
        const nextLanguage = payload.template?.language === "es" ? "es" : "en";
        const count = Math.min(10, Math.max(1, Number(payload.participantCount) || payload.participants?.length || 1));
        setLanguage(nextLanguage);
        setTemplate(payload.template);
        setPeople(Array.from({ length: count }, (_, index) => blankPerson(payload.participants?.[index])));
        setSteps(buildKioskSteps(payload.template, count));
        const known = (payload.template?.testTypes || []).find(([, label]) => String(label).toLowerCase() === String(payload.testType || "").trim().toLowerCase());
        if (known) setTestType(known[0]);
        else if (payload.testType) {
          setTestType("other");
          setTestTypeOther(payload.testType);
        }
        setFinished(payload.status === "signed");
      })
      .catch(() => {
        if (!gone) setMessage("handoff");
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!step || step.kind === "thanks") {
      if (step?.kind === "thanks") {
        const timer = window.setTimeout(() => setCursor(0), THANK_YOU_MS);
        return () => window.clearTimeout(timer);
      }
      return undefined;
    }
    const delay = step.kind === "welcome" ? WELCOME_IDLE_MS : FORM_IDLE_MS;
    let timer = window.setTimeout(onIdle, delay);
    const bump = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onIdle, delay);
    };
    window.addEventListener("pointerdown", bump);
    window.addEventListener("keydown", bump);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
    };
  }, [cursor, step?.kind, people, collector]);

  useEffect(() => {
    if (step?.kind !== "sign") return undefined;
    setInk(false);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => padRef.current?.clear());
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previous;
    };
  }, [cursor, step?.kind]);

  async function onIdle() {
    if (step.kind === "welcome") {
      endCustomerScreen();
      navigate("/kiosk/consent", { replace: true });
      return;
    }
    const signers = stripSignatures(signaturesFrom(people, collector, ""));
    try {
      await kioskFetch("/draft", { signers });
    } catch {
      setMessage("handoff");
    }
    setPeople((rows) => rows.map((person) => ({ ...person, signaturePng: "", guardianSignature: "" })));
    setCollector((row) => ({ ...row, signaturePng: "" }));
    setCursor(0);
  }

  const chooseLanguage = async (next) => {
    setMessage("");
    try {
      const payload = await kioskFetch("/language", { language: next });
      const count = people.length || 1;
      setLanguage(next);
      setTemplate(payload.template);
      setSteps(buildKioskSteps(payload.template, count));
    } catch (err) {
      setMessage(err.code === "template_unavailable" ? "language" : "handoff");
    }
  };

  const person = people[step.index] || people[0];
  const ackItems = step.role === "collector"
    ? [template?.collectorAcknowledgment].filter(Boolean)
    : (template?.acknowledgments || []);
  const ackState = step.role === "guardian"
    ? person?.guardianAcks
    : step.role === "collector"
      ? collector.acknowledgments
      : person?.acknowledgments;

  const toggleAck = (id) => {
    if (step.role === "collector") {
      setCollector((row) => ({ ...row, acknowledgments: { ...row.acknowledgments, [id]: !row.acknowledgments[id] } }));
      return;
    }
    setPeople((rows) => rows.map((row, index) => {
      if (index !== step.index) return row;
      if (step.role === "guardian") return { ...row, guardianAcks: { ...row.guardianAcks, [id]: !row.guardianAcks[id] } };
      return { ...row, acknowledgments: { ...row.acknowledgments, [id]: !row.acknowledgments[id] } };
    }));
  };

  const patchPerson = (patch) => {
    setPeople((rows) => rows.map((row, index) => (index === step.index ? { ...row, ...patch } : row)));
  };

  const goNext = () => {
    setMessage("");
    if (step.kind === "testType" && (!testType || (testType === "other" && !testTypeOther.trim()))) {
      setMessage("incomplete");
      return;
    }
    if (step.kind === "acks" && !acksComplete(ackItems, ackState)) return;
    if (step.kind === "details") {
      const dob = dobFromParts(person?.year, person?.month, person?.day);
      if (!person?.printedName?.trim() || !dob || !person?.biologicalSex) {
        setMessage("incomplete");
        return;
      }
      setSteps((current) => (
        isUnder18(dob) === true
          ? withGuardianSteps(current, step.index, cursor)
          : withoutGuardianSteps(current, step.index)
      ));
    }
    if (step.kind === "guardian" && (!person?.guardianName?.trim() || !person?.guardianRelationship?.trim())) {
      setMessage("incomplete");
      return;
    }
    if (step.kind === "collector" && !collector.printedName.trim()) {
      setMessage("incomplete");
      return;
    }
    setCursor((value) => value + 1);
  };

  const saveStroke = () => {
    const pad = padRef.current;
    if (!pad || pad.isEmpty()) return;
    const signaturePng = pad.toDataURL("image/png");
    if (step.role === "collector") setCollector((row) => ({ ...row, signaturePng }));
    else if (step.role === "guardian") patchPerson({ guardianSignature: signaturePng });
    else patchPerson({ signaturePng });
    setCursor((value) => value + 1);
  };

  const testLabel = testType === "other"
    ? testTypeOther.trim()
    : (template?.testTypes || []).find(([id]) => id === testType)?.[1] || "";

  const submit = async () => {
    const signatures = signaturesFrom(people, collector, testLabel);
    const errors = validateConsentSubmission(template, signatures);
    if (errors.length) {
      setMessage("incomplete");
      return;
    }
    setBusy(true);
    try {
      await kioskFetch("/submit", { signatures, test_type: testLabel });
      setFinished(true);
      setCursor(steps.findIndex((item) => item.kind === "thanks"));
    } catch {
      setMessage("handoff");
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setBusy(true);
    try {
      await kioskFetch("/exit", { pin });
      endCustomerScreen();
      navigate("/kiosk/consent", { replace: true });
    } catch {
      setMessage("pin");
      setBusy(false);
    }
  };

  const emailAgreed = people.some((row) => row.acknowledgments?.email_results === true);
  const thanks = thankYouCopy(language, emailAgreed);
  const years = useMemo(() => {
    const current = denverDateParts().year;
    return Array.from({ length: 111 }, (_, index) => String(current - index));
  }, []);
  const dayCount = daysInMonth(person?.year, person?.month);
  const notice = message === "handoff"
    ? copy.handoff
    : message === "language"
      ? copy.languageMissing
      : message === "pin"
        ? copy.pinWrong
        : message === "incomplete"
          ? (language === "es" ? "Complete esta pantalla para continuar." : "Fill in this screen before you continue.")
          : "";

  return (
    <div className="min-h-screen select-none bg-white px-4 py-5 text-lg text-slate-900" style={{ overscrollBehavior: "none" }}>
      <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-3xl flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          {step.kind !== "welcome" && step.kind !== "thanks" ? (
            <p className="text-lg">{cursor} / {steps.length - 2}</p>
          ) : <span />}
          <button type="button" className={`${control} border`} onClick={() => { setPinOpen(true); setPin(""); setMessage(""); }}>{copy.staff}</button>
        </div>
        {step.kind !== "welcome" && step.kind !== "thanks" ? (
          <div className="h-2 rounded bg-slate-200">
            <div className="h-2 rounded bg-blue-700" style={{ width: `${Math.round((cursor / (steps.length - 2)) * 100)}%` }} />
          </div>
        ) : null}
        {notice ? <p className="text-lg">{notice}</p> : null}

        {step.kind === "welcome" ? (
          <div className="flex flex-1 flex-col justify-center gap-4">
            <h1 className="text-3xl font-semibold">{copy.welcomeTitle}</h1>
            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" className={`${control} flex-1 border ${language === "en" ? "bg-blue-700 text-white" : ""}`} disabled={!template} onClick={() => chooseLanguage("en")}>English</button>
              <button type="button" className={`${control} flex-1 border ${language === "es" ? "bg-blue-700 text-white" : ""}`} disabled={!template} onClick={() => chooseLanguage("es")}>Español</button>
            </div>
            {finished ? <p>{copy.finished}</p> : null}
            <button type="button" className={`${control} bg-blue-700 text-white disabled:opacity-40`} disabled={!template} onClick={() => (finished ? setMessage("handoff") : setCursor(1))}>{copy.start}</button>
          </div>
        ) : null}

        {step.kind === "section" ? (
          <article className="flex flex-1 flex-col gap-4">
            <h1 className="text-2xl font-semibold">{step.section.title}</h1>
            <p className="whitespace-pre-wrap text-lg leading-relaxed">{step.section.body}</p>
          </article>
        ) : null}

        {step.kind === "testType" ? (
          <div className="flex flex-1 flex-col gap-4">
            <h1 className="text-2xl font-semibold">{copy.testType}</h1>
            <p>{copy.testTypeHelp}</p>
            <div className="flex flex-col gap-3">
              {(template?.testTypes || []).map(([id, label]) => (
                <button key={id} type="button" className={`${control} border text-left ${testType === id ? "bg-blue-700 text-white" : ""}`} onClick={() => setTestType(id)}>{label}</button>
              ))}
            </div>
            {testType === "other" ? (
              <label className="flex flex-col gap-2">
                {copy.otherSpecify}
                <input className={`${control} select-text border`} value={testTypeOther} onChange={(event) => setTestTypeOther(event.target.value)} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
              </label>
            ) : null}
          </div>
        ) : null}

        {step.kind === "acks" ? (
          <div className="flex flex-1 flex-col gap-4">
            {ackItems.some((item) => !item.required) ? <h2 className="text-2xl font-semibold">{copy.optionalHeading}</h2> : null}
            {ackItems.filter((item) => !item.required).map((item) => (
              <label key={item.id} className="flex items-start gap-3 text-lg">
                <input type="checkbox" className="mt-1 h-11 w-11 shrink-0" checked={ackState?.[item.id] === true} onChange={() => toggleAck(item.id)} />
                <span>{item.text}</span>
              </label>
            ))}
            <h2 className="text-2xl font-semibold">{copy.requiredHeading}</h2>
            {ackItems.filter((item) => item.required).map((item) => (
              <label key={item.id} className="flex items-start gap-3 text-lg">
                <input type="checkbox" className="mt-1 h-11 w-11 shrink-0" checked={ackState?.[item.id] === true} onChange={() => toggleAck(item.id)} />
                <span>{item.text}</span>
              </label>
            ))}
          </div>
        ) : null}

        {step.kind === "details" && person ? (
          <div className="flex flex-1 flex-col gap-4">
            <label className="flex flex-col gap-2 text-lg">
              {copy.name}
              <input className={`${control} select-text border`} value={person.printedName} onChange={(event) => patchPerson({ printedName: event.target.value })} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
            </label>
            <p className="text-lg">{copy.sex}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              {[["female", copy.female], ["male", copy.male]].map(([value, label]) => (
                <button key={value} type="button" className={`${control} flex-1 border ${person.biologicalSex === value ? "bg-blue-700 text-white" : ""}`} onClick={() => patchPerson({ biologicalSex: value })}>{label}</button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-2">{copy.month}
                <select className={`${control} border bg-white`} value={person.month} onChange={(event) => patchPerson({ month: event.target.value, day: "" })}>
                  <option value="">{copy.choose}</option>
                  {monthChoices(language).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-2">{copy.day}
                <select className={`${control} border bg-white`} value={person.day} onChange={(event) => patchPerson({ day: event.target.value })}>
                  <option value="">{copy.choose}</option>
                  {Array.from({ length: dayCount }, (_, index) => String(index + 1).padStart(2, "0")).map((value) => (
                    <option key={value} value={value}>{Number(value)}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-2">{copy.year}
                <select className={`${control} border bg-white`} value={person.year} onChange={(event) => patchPerson({ year: event.target.value, day: "" })}>
                  <option value="">{copy.choose}</option>
                  {years.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-2 text-lg">
              {copy.email}
              <input inputMode="email" autoComplete="email" className={`${control} select-text border`} value={person.email} onChange={(event) => patchPerson({ email: event.target.value })} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
            </label>
            <label className="flex flex-col gap-2 text-lg">
              {copy.phone}
              <input inputMode="tel" autoComplete="tel" className={`${control} select-text border`} value={person.phone} onChange={(event) => patchPerson({ phone: event.target.value })} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
            </label>
          </div>
        ) : null}

        {step.kind === "guardian" && person ? (
          <div className="flex flex-1 flex-col gap-4">
            <h1 className="text-2xl font-semibold">{copy.guardianTitle}</h1>
            <p>{copy.guardianBody}</p>
            <label className="flex flex-col gap-2">
              {copy.guardianName}
              <input className={`${control} select-text border`} value={person.guardianName} onChange={(event) => patchPerson({ guardianName: event.target.value })} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
            </label>
            <label className="flex flex-col gap-2">
              {copy.relationship}
              <input className={`${control} select-text border`} value={person.guardianRelationship} onChange={(event) => patchPerson({ guardianRelationship: event.target.value })} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
            </label>
            <label className="flex flex-col gap-2">
              {copy.email}
              <input inputMode="email" autoComplete="email" className={`${control} select-text border`} value={person.guardianEmail} onChange={(event) => patchPerson({ guardianEmail: event.target.value })} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
            </label>
            <label className="flex flex-col gap-2">
              {copy.phone}
              <input inputMode="tel" autoComplete="tel" className={`${control} select-text border`} value={person.guardianPhone} onChange={(event) => patchPerson({ guardianPhone: event.target.value })} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
            </label>
          </div>
        ) : null}

        {step.kind === "collector" ? (
          <div className="flex flex-1 flex-col gap-4">
            <h1 className="text-2xl font-semibold">{copy.collectorTitle}</h1>
            <p>{copy.collectorBody}</p>
            <label className="flex flex-col gap-2">
              {copy.name}
              <input className={`${control} select-text border`} value={collector.printedName} onChange={(event) => setCollector((row) => ({ ...row, printedName: event.target.value }))} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
            </label>
          </div>
        ) : null}

        {step.kind === "sign" ? (
          <div className="flex flex-1 flex-col gap-4">
            <h1 className="text-2xl font-semibold">{copy.signTitle}</h1>
            <SignatureCanvas
              ref={padRef}
              penColor="#111827"
              minWidth={1.2}
              maxWidth={3}
              onEnd={() => setInk(Boolean(padRef.current && !padRef.current.isEmpty()))}
              canvasProps={{ width: Math.min(720, typeof window !== "undefined" ? window.innerWidth - 32 : 720), height: 220, className: "h-[220px] w-full rounded-lg border bg-white touch-none", style: { touchAction: "none", height: "220px" } }}
            />
            <div className="flex gap-3">
              <button type="button" className={`${control} border`} onClick={() => { padRef.current?.clear(); setInk(false); }}>{copy.clear}</button>
              <button type="button" className={`${control} bg-blue-700 text-white disabled:opacity-40`} disabled={!ink} onClick={saveStroke}>{copy.done}</button>
            </div>
          </div>
        ) : null}

        {step.kind === "review" ? (
          <div className="flex flex-1 flex-col gap-4">
            <h1 className="text-2xl font-semibold">{copy.reviewTitle}</h1>
            <ul className="flex flex-col gap-3">
              {people.map((row, index) => (
                <li key={`person-${index}`}>
                  <p>{row.printedName}</p>
                  {isUnder18(dobFromParts(row.year, row.month, row.day)) === true ? <p>{copy.guardianFor} {row.printedName}: {row.guardianName}</p> : null}
                </li>
              ))}
              <li>{copy.collectorTitle}: {collector.printedName}</li>
            </ul>
            <button type="button" className={`${control} bg-blue-700 text-white`} disabled={busy} onClick={submit}>{copy.submit}</button>
          </div>
        ) : null}

        {step.kind === "thanks" ? (
          <div className="flex flex-1 flex-col justify-center gap-4">
            <h1 className="text-3xl font-semibold">{thanks.heading}</h1>
            <p>{thanks.saved}</p>
            {thanks.email ? <p>{thanks.email}</p> : null}
            <p>{thanks.phone}</p>
            <p>{thanks.address}</p>
            <button type="button" className={`${control} bg-blue-700 text-white`} onClick={() => { setPinOpen(true); setPin(""); }}>{thanks.done}</button>
          </div>
        ) : null}

        {step.kind !== "welcome" && step.kind !== "sign" && step.kind !== "thanks" && step.kind !== "review" ? (
          <div className="mt-auto flex gap-3 pt-4">
            <button type="button" className={`${control} border`} onClick={() => setCursor((value) => Math.max(0, value - 1))}>{copy.back}</button>
            <button
              type="button"
              className={`${control} bg-blue-700 text-white disabled:opacity-40`}
              disabled={step.kind === "acks" && !acksComplete(ackItems, ackState)}
              onClick={goNext}
            >
              {copy.next}
            </button>
          </div>
        ) : null}
        {step.kind === "sign" || step.kind === "review" ? (
          <button type="button" className={`${control} mt-auto border`} onClick={() => setCursor((value) => Math.max(0, value - 1))}>{copy.back}</button>
        ) : null}
      </div>

      {pinOpen ? (
        <div className="fixed inset-0 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center">
          <div className="flex w-full max-w-md flex-col gap-4 rounded-xl bg-white p-4">
            <h2 className="text-2xl font-semibold">{copy.pinTitle}</h2>
            <p>{copy.pinHelp}</p>
            <input className={`${control} select-text border`} inputMode="numeric" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))} onFocus={(event) => window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300)} />
            {message === "pin" ? <p>{copy.pinWrong}</p> : null}
            <div className="flex gap-3">
              <button type="button" className={`${control} border`} onClick={() => setPinOpen(false)}>{copy.back}</button>
              <button type="button" className={`${control} bg-blue-700 text-white`} disabled={busy} onClick={leave}>{copy.done}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
