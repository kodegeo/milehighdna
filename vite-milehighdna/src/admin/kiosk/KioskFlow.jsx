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
  firstDetailsGap,
  keepDay,
  kioskChrome,
  monthChoices,
  stripSignatures,
  thankYouCopy,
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

function signaturesFrom(people, collector, testType, acknowledgments) {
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
      acknowledgments,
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
        acknowledgments,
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

function focusField(event) {
  window.setTimeout(() => event.target.scrollIntoView({ block: "center" }), 300);
}

function PersonFields({ person, index, total, language, copy, years, tried, missing, onPatch }) {
  const age = isUnder18(dobFromParts(person.year, person.month, person.day));
  const minor = age === true;
  const dayCount = daysInMonth(person.year, person.month);
  const gap = (code) => tried && missing === `${index}-${code}`;
  return (
    <div className="flex flex-col gap-4">
      {total > 1 ? <h2 className="text-2xl font-semibold">{copy.personOf(index + 1, total)}</h2> : null}
      <label id={`field-${index}-name`} className="flex flex-col gap-2 text-lg">
        {copy.name}
        <input className={`${control} select-text border ${gap("name") ? "border-red-600" : ""}`} value={person.printedName} onChange={(event) => onPatch({ printedName: event.target.value })} onFocus={focusField} />
        {gap("name") ? <p>{copy.missingName}</p> : null}
      </label>
      <div id={`field-${index}-sex`} className="flex flex-col gap-3">
        <p className="text-lg">{copy.sex}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          {[["female", copy.female], ["male", copy.male]].map(([value, label]) => (
            <button key={value} type="button" className={`${control} flex-1 border ${person.biologicalSex === value ? "bg-blue-700 text-white" : ""} ${gap("sex") ? "border-red-600" : ""}`} onClick={() => onPatch({ biologicalSex: value })}>{label}</button>
          ))}
        </div>
        {gap("sex") ? <p>{copy.missingSex}</p> : null}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label id={`field-${index}-month`} className="flex flex-col gap-2">{copy.month}
          <select className={`${control} border bg-white ${gap("month") ? "border-red-600" : ""}`} value={person.month} onChange={(event) => onPatch({ month: event.target.value, day: keepDay(person.year, event.target.value, person.day) })}>
            <option value="">{copy.choose}</option>
            {monthChoices(language).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {gap("month") ? <p>{copy.missingMonth}</p> : null}
        </label>
        <label id={`field-${index}-day`} className="flex flex-col gap-2">{copy.day}
          <select className={`${control} border bg-white ${gap("day") ? "border-red-600" : ""}`} value={person.day} onChange={(event) => onPatch({ day: event.target.value })}>
            <option value="">{copy.choose}</option>
            {Array.from({ length: dayCount }, (_, option) => String(option + 1).padStart(2, "0")).map((value) => (
              <option key={value} value={value}>{Number(value)}</option>
            ))}
          </select>
          {gap("day") ? <p>{copy.missingDay}</p> : null}
        </label>
        <label id={`field-${index}-year`} className="flex flex-col gap-2">{copy.year}
          <select className={`${control} border bg-white ${gap("year") ? "border-red-600" : ""}`} value={person.year} onChange={(event) => onPatch({ year: event.target.value, day: keepDay(event.target.value, person.month, person.day) })}>
            <option value="">{copy.choose}</option>
            {years.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          {gap("year") ? <p>{copy.missingYear}</p> : null}
        </label>
      </div>
      <label className="flex flex-col gap-2 text-lg">
        {copy.email}
        <input inputMode="email" autoComplete="email" className={`${control} select-text border`} value={person.email} onChange={(event) => onPatch({ email: event.target.value })} onFocus={focusField} />
      </label>
      <label className="flex flex-col gap-2 text-lg">
        {copy.phone}
        <input inputMode="tel" autoComplete="tel" className={`${control} select-text border`} value={person.phone} onChange={(event) => onPatch({ phone: event.target.value })} onFocus={focusField} />
      </label>
      {age === false ? <p>{copy.signsSelf}</p> : null}
      {minor ? (
        <div id={`field-${index}-guardian`} className="flex flex-col gap-4">
          <h2 className="text-2xl font-semibold">{copy.guardianTitle}</h2>
          <p>{copy.guardianBody}</p>
          <label className="flex flex-col gap-2">
            {copy.guardianName}
            <input className={`${control} select-text border ${gap("guardian") ? "border-red-600" : ""}`} value={person.guardianName} onChange={(event) => onPatch({ guardianName: event.target.value })} onFocus={focusField} />
          </label>
          <label className="flex flex-col gap-2">
            {copy.relationship}
            <input className={`${control} select-text border ${gap("guardian") ? "border-red-600" : ""}`} value={person.guardianRelationship} onChange={(event) => onPatch({ guardianRelationship: event.target.value })} onFocus={focusField} />
          </label>
          <label className="flex flex-col gap-2">
            {copy.email}
            <input inputMode="email" autoComplete="email" className={`${control} select-text border`} value={person.guardianEmail} onChange={(event) => onPatch({ guardianEmail: event.target.value })} onFocus={focusField} />
          </label>
          <label className="flex flex-col gap-2">
            {copy.phone}
            <input inputMode="tel" autoComplete="tel" className={`${control} select-text border`} value={person.guardianPhone} onChange={(event) => onPatch({ guardianPhone: event.target.value })} onFocus={focusField} />
          </label>
          {gap("guardian") ? <p>{copy.missingGuardian}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

function SignaturePad({ onChange, clearLabel }) {
  const padRef = useRef(null);
  const canvasProps = useMemo(() => ({
    width: Math.min(720, typeof window !== "undefined" ? window.innerWidth - 32 : 720),
    height: 220,
    className: "h-[220px] w-full rounded-lg border bg-white touch-none",
    style: { touchAction: "none", height: "220px" },
  }), []);
  return (
    <>
      <SignatureCanvas
        ref={padRef}
        penColor="#111827"
        minWidth={1.2}
        maxWidth={3}
        onBegin={() => { document.body.style.overflow = "hidden"; }}
        onEnd={() => {
          document.body.style.overflow = "";
          const pad = padRef.current;
          onChange(pad && !pad.isEmpty() ? pad.toDataURL("image/png") : "");
        }}
        canvasProps={canvasProps}
      />
      <button type="button" className={`${control} border`} onClick={() => { padRef.current?.clear(); onChange(""); }}>{clearLabel}</button>
    </>
  );
}

export default function KioskFlow() {
  const navigate = useNavigate();
  const [language, setLanguage] = useState("en");
  const [template, setTemplate] = useState(null);
  const [people, setPeople] = useState([]);
  const [acknowledgments, setAcknowledgments] = useState({});
  const [collector, setCollector] = useState({ printedName: "", acknowledgments: {}, signaturePng: "" });
  const [steps, setSteps] = useState([{ id: "welcome", kind: "welcome" }]);
  const [cursor, setCursor] = useState(0);
  const [finished, setFinished] = useState(false);
  const [tried, setTried] = useState(false);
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
  }, [cursor, step?.kind, people, collector, acknowledgments]);

  async function onIdle() {
    if (step.kind === "welcome") {
      endCustomerScreen();
      navigate("/kiosk/consent", { replace: true });
      return;
    }
    const signers = stripSignatures(signaturesFrom(people, collector, "", acknowledgments));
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

  const askTestType = (template?.testTypes || []).length > 0;
  const missing = step.kind === "details"
    ? firstDetailsGap(people, {
      askTestType,
      testType,
      testTypeOther,
      guardianFor: (row) => isUnder18(dobFromParts(row?.year, row?.month, row?.day)) === true,
    })
    : "";
  const boxesReady = acksComplete(template?.acknowledgments, acknowledgments);

  const toggleAck = (id) => {
    setAcknowledgments((current) => ({ ...current, [id]: !current[id] }));
  };

  const patchPerson = (personIndex, patch) => {
    setPeople((rows) => rows.map((row, index) => (index === personIndex ? { ...row, ...patch } : row)));
  };

  const goNext = () => {
    setMessage("");
    if (step.kind === "read" && !boxesReady) return;
    if (missing) {
      setTried(true);
      window.requestAnimationFrame(() => {
        document.getElementById(`field-${missing}`)?.scrollIntoView({ block: "center" });
      });
      return;
    }
    setTried(false);
    setCursor((value) => value + 1);
  };

  const testLabel = testType === "other"
    ? testTypeOther.trim()
    : (template?.testTypes || []).find(([id]) => id === testType)?.[1] || "";

  const submit = async (readySignatures) => {
    const signatures = readySignatures || signaturesFrom(people, collector, testLabel, acknowledgments);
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

  const finishSignature = async () => {
    for (let index = 0; index < people.length; index += 1) {
      const row = people[index];
      const underage = isUnder18(dobFromParts(row.year, row.month, row.day)) === true;
      const ownSigned = String(row.signaturePng || "").startsWith("data:image/png");
      const guardianSigned = String(row.guardianSignature || "").startsWith("data:image/png");
      if (underage && !guardianSigned) {
        setTried(true);
        document.getElementById(`sign-guardian-${index}`)?.scrollIntoView({ block: "center" });
        return;
      }
      if (!underage && !ownSigned) {
        setTried(true);
        document.getElementById(`sign-${index}`)?.scrollIntoView({ block: "center" });
        return;
      }
    }
    if (!collector.printedName.trim() || !String(collector.signaturePng || "").startsWith("data:image/png")) {
      setTried(true);
      document.getElementById(collector.printedName.trim() ? "sign-collector" : "field-name")?.scrollIntoView({ block: "center" });
      return;
    }
    await submit(signaturesFrom(people, collector, testLabel, acknowledgments));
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

  const emailAgreed = acknowledgments.email_results === true;
  const thanks = thankYouCopy(language, emailAgreed);
  const years = useMemo(() => {
    const current = denverDateParts().year;
    return Array.from({ length: 111 }, (_, index) => String(current - index));
  }, []);
  const notice = message === "handoff"
    ? copy.handoff
    : message === "language"
      ? copy.languageMissing
      : message === "pin"
        ? copy.pinWrong
        : message === "incomplete"
          ? copy.stillMissing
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

        {step.kind === "read" ? (
          <article className="flex flex-col gap-6">
            <h1 className="text-2xl font-semibold">{template?.title}</h1>
            <p>{copy.scrollHint}</p>
            {(template?.sections || []).map((section) => (
              <section key={section.id} className="flex flex-col gap-3">
                <h2 className="text-xl font-semibold">{section.title}</h2>
                <p className="whitespace-pre-wrap leading-relaxed">{section.body}</p>
              </section>
            ))}
            {(template?.acknowledgments || []).some((item) => !item.required) ? <h2 className="text-2xl font-semibold">{copy.optionalHeading}</h2> : null}
            {(template?.acknowledgments || []).filter((item) => !item.required).map((item) => (
              <label key={item.id} className="flex items-start gap-3 text-lg">
                <input type="checkbox" className="mt-1 h-11 w-11 shrink-0" checked={acknowledgments[item.id] === true} onChange={() => toggleAck(item.id)} />
                <span>{item.text}</span>
              </label>
            ))}
            <h2 className="text-2xl font-semibold">{copy.requiredHeading}</h2>
            {(template?.acknowledgments || []).filter((item) => item.required).map((item) => (
              <label key={item.id} className="flex items-start gap-3 text-lg">
                <input type="checkbox" className="mt-1 h-11 w-11 shrink-0" checked={acknowledgments[item.id] === true} onChange={() => toggleAck(item.id)} />
                <span>{item.text}</span>
              </label>
            ))}
            {boxesReady ? null : <p>{copy.checkBoxes}</p>}
          </article>
        ) : null}

        {step.kind === "details" ? (
          <div className="flex flex-col gap-8">
            {askTestType ? (
              <div id="field-test" className="flex flex-col gap-3">
                <h1 className="text-2xl font-semibold">{copy.testType}</h1>
                <p>{copy.testTypeHelp}</p>
                {(template?.testTypes || []).map(([id, label]) => (
                  <button key={id} type="button" className={`${control} border text-left ${testType === id ? "bg-blue-700 text-white" : ""}`} onClick={() => setTestType(id)}>{label}</button>
                ))}
                {testType === "other" ? (
                  <label className="flex flex-col gap-2">
                    {copy.otherSpecify}
                    <input className={`${control} select-text border`} value={testTypeOther} onChange={(event) => setTestTypeOther(event.target.value)} onFocus={focusField} />
                  </label>
                ) : null}
                {tried && missing === "test" ? <p>{copy.missingTest}</p> : null}
              </div>
            ) : null}
            {people.map((person, index) => (
              <PersonFields
                key={`person-${index}`}
                person={person}
                index={index}
                total={people.length}
                language={language}
                copy={copy}
                years={years}
                tried={tried}
                missing={missing}
                onPatch={(patch) => patchPerson(index, patch)}
              />
            ))}
          </div>
        ) : null}

        {step.kind === "sign" ? (
          <div className="flex flex-col gap-6">
            <h1 className="text-2xl font-semibold">{copy.signTitle}</h1>
            {people.map((person, index) => {
              const underage = isUnder18(dobFromParts(person.year, person.month, person.day)) === true;
              return (
                <div key={`sign-${index}`} className="flex flex-col gap-4">
                  {people.length > 1 ? <h2 className="text-2xl font-semibold">{copy.personOf(index + 1, people.length)}</h2> : null}
                  {underage ? (
                    <div id={`sign-guardian-${index}`} className="flex flex-col gap-3">
                      <h2 className="text-2xl font-semibold">{copy.guardianSign}</h2>
                      <p>{copy.guardianBody}</p>
                      {person.printedName ? <p>{person.printedName}</p> : null}
                      <SignaturePad clearLabel={copy.clear} onChange={(png) => patchPerson(index, { guardianSignature: png })} />
                      {tried && !String(person.guardianSignature || "").startsWith("data:image/png") ? <p>{copy.guardianSign}</p> : null}
                    </div>
                  ) : (
                    <div id={`sign-${index}`} className="flex flex-col gap-3">
                      <p>{person.printedName ? `${copy.yourSignature}: ${person.printedName}` : copy.yourSignature}</p>
                      <SignaturePad clearLabel={copy.clear} onChange={(png) => patchPerson(index, { signaturePng: png })} />
                      {tried && !String(person.signaturePng || "").startsWith("data:image/png") ? <p>{copy.signTitle}</p> : null}
                    </div>
                  )}
                </div>
              );
            })}
            <div id="sign-collector" className="flex flex-col gap-4">
              <h2 className="text-2xl font-semibold">{copy.collectorTitle}</h2>
              <p>{copy.collectorBody}</p>
              <label id="field-name" className="flex flex-col gap-2">
                {copy.name}
                <input className={`${control} select-text border ${tried && !collector.printedName.trim() ? "border-red-600" : ""}`} value={collector.printedName} onChange={(event) => setCollector((row) => ({ ...row, printedName: event.target.value }))} onFocus={focusField} />
                {tried && !collector.printedName.trim() ? <p>{copy.missingName}</p> : null}
              </label>
              <SignaturePad clearLabel={copy.clear} onChange={(png) => setCollector((row) => ({ ...row, signaturePng: png }))} />
              {tried && !String(collector.signaturePng || "").startsWith("data:image/png") ? <p>{copy.signTitle}</p> : null}
            </div>
            <button type="button" className={`${control} bg-blue-700 text-white disabled:opacity-40`} disabled={busy} onClick={finishSignature}>{copy.submit}</button>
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

        {step.kind !== "welcome" && step.kind !== "sign" && step.kind !== "thanks" ? (
          <div className="mt-auto flex gap-3 pt-4">
            <button type="button" className={`${control} border`} onClick={() => { setTried(false); setCursor((value) => Math.max(0, value - 1)); }}>{copy.back}</button>
            <button
              type="button"
              className={`${control} bg-blue-700 text-white disabled:opacity-40`}
              disabled={step.kind === "read" && !boxesReady}
              onClick={goNext}
            >
              {copy.next}
            </button>
          </div>
        ) : null}
        {step.kind === "sign" ? (
          <button type="button" className={`${control} mt-auto border`} onClick={() => { setTried(false); setCursor((value) => Math.max(0, value - 1)); }}>{copy.back}</button>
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
