import React from "react";

export default function CustomerForm({ t, draft, onChange, onSubmit, submitLabel, lockCode = false }) {
  const set = (name, value) => onChange({ ...draft, [name]: value });

  return (
    <form onSubmit={onSubmit} className="bg-white rounded shadow p-4 mb-4 grid md:grid-cols-2 gap-3">
      {[
        ["first_name", t.firstName, true],
        ["last_name", t.lastName, true],
        ["email", t.email, false],
        ["phone", t.phone, false],
        ["test_type", t.testType, false],
      ].map(([name, label, required]) => (
        <label key={name} className="text-sm text-slate-700">
          {label}
          <input
            required={required}
            value={draft[name]}
            onChange={(event) => set(name, event.target.value)}
            className="mt-1 w-full border rounded px-3 py-2"
          />
        </label>
      ))}
      <label className="text-sm text-slate-700">
        {t.customerCode}
        <input
          readOnly={lockCode}
          value={draft.customer_code}
          onChange={(event) => set("customer_code", event.target.value)}
          className={`mt-1 w-full border rounded px-3 py-2 ${lockCode ? "bg-slate-50" : ""}`}
        />
        <span className="block text-xs text-slate-500 mt-1">{lockCode ? t.codeAssignedOnSave : t.codeTypoHelp}</span>
      </label>
      <label className="text-sm text-slate-700">
        {t.externalCaseNumber}
        <input
          value={draft.external_case_number || ""}
          onChange={(event) => set("external_case_number", event.target.value)}
          className="mt-1 w-full border rounded px-3 py-2"
        />
        <span className="block text-xs text-slate-500 mt-1">{t.externalCaseHelp}</span>
      </label>
      <label className="text-sm text-slate-700">
        {t.participantCount}
        <input
          required
          type="number"
          min="1"
          max="10"
          step="1"
          value={draft.participant_count}
          onChange={(event) => set("participant_count", event.target.value)}
          className="mt-1 w-full border rounded px-3 py-2"
        />
        <span className="block text-xs text-slate-500 mt-1">{t.participantCountHelp}</span>
      </label>
      <label className="text-sm text-slate-700">
        {t.dob}
        <input
          type="date"
          value={draft.date_of_birth}
          onChange={(event) => set("date_of_birth", event.target.value)}
          className="mt-1 w-full border rounded px-3 py-2"
        />
      </label>
      <label className="text-sm text-slate-700">
        {t.languagePref}
        <select
          value={draft.preferred_language}
          onChange={(event) => set("preferred_language", event.target.value)}
          className="mt-1 w-full border rounded px-3 py-2"
        >
          <option value="en">English</option>
          <option value="es">Español</option>
        </select>
      </label>
      <label className="text-sm text-slate-700 md:col-span-2">
        {t.address}
        <textarea
          value={draft.mailing_address}
          onChange={(event) => set("mailing_address", event.target.value)}
          className="mt-1 w-full border rounded px-3 py-2 min-h-20"
        />
        <span className="block text-xs text-slate-500 mt-1">{t.addressHelp}</span>
      </label>
      <label className="text-sm text-slate-700 md:col-span-2">
        {t.notes}
        <textarea
          value={draft.notes}
          onChange={(event) => set("notes", event.target.value)}
          className="mt-1 w-full border rounded px-3 py-2 min-h-24"
        />
      </label>
      <div className="md:col-span-2">
        <button type="submit" className="bg-blue-700 text-white px-4 py-2 rounded">{submitLabel}</button>
      </div>
    </form>
  );
}
