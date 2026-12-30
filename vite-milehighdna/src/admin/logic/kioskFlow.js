export const WELCOME_IDLE_MS = 2 * 60 * 1000;
export const FORM_IDLE_MS = 5 * 60 * 1000;
export const THANK_YOU_MS = 60 * 1000;

const MONTHS = [
  ["01", "January", "enero"],
  ["02", "February", "febrero"],
  ["03", "March", "marzo"],
  ["04", "April", "abril"],
  ["05", "May", "mayo"],
  ["06", "June", "junio"],
  ["07", "July", "julio"],
  ["08", "August", "agosto"],
  ["09", "September", "septiembre"],
  ["10", "October", "octubre"],
  ["11", "November", "noviembre"],
  ["12", "December", "diciembre"],
];

export function monthChoices(language) {
  const index = language === "es" ? 2 : 1;
  return MONTHS.map((row) => [row[0], row[index]]);
}

export function daysInMonth(year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!y || m < 1 || m > 12) return 31;
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function dobFromParts(year, month, day) {
  const y = String(year || "");
  const m = String(month || "").padStart(2, "0");
  const d = String(day || "").padStart(2, "0");
  if (!/^\d{4}$/.test(y) || !/^\d{2}$/.test(m) || !/^\d{2}$/.test(d)) return "";
  const max = daysInMonth(y, m);
  if (Number(d) < 1 || Number(d) > max) return "";
  return `${y}-${m}-${d}`;
}

export function acksComplete(items, acknowledgments) {
  return (items || []).filter((item) => item?.required).every((item) => acknowledgments?.[item.id] === true);
}

export function stripSignatures(signers) {
  return (signers || []).map((signer) => {
    const next = { ...signer, signaturePng: "", guardianSignature: "" };
    if (next.guardian) next.guardian = { ...next.guardian, signaturePng: "" };
    return next;
  });
}

export function kioskChrome(language) {
  const es = language === "es";
  return {
    welcomeTitle: es ? "Consentimiento" : "Consent",
    start: es ? "Comenzar" : "Start",
    next: es ? "Siguiente" : "Next",
    back: es ? "Atrás" : "Back",
    clear: es ? "Borrar" : "Clear",
    done: es ? "Listo" : "Done",
    submit: es ? "Enviar" : "Submit",
    staff: es ? "Personal" : "Staff",
    pinTitle: es ? "Código del personal" : "Staff code",
    pinHelp: es ? "Pida al personal que ingrese su código para salir." : "Ask a staff member to enter their code to leave.",
    pinWrong: es ? "Ese código no coincide." : "That code does not match.",
    handoff: es ? "Entregue esta tableta a un miembro del personal." : "Please hand this tablet to a staff member.",
    finished: es ? "Este formulario ya quedó guardado. Entregue la tableta al personal." : "This form is already saved. Please hand the tablet to a staff member.",
    languageMissing: es ? "Este formulario todavía no está en español." : "This form is not available in that language yet.",
    name: es ? "Nombre completo" : "Full name",
    month: es ? "Mes de nacimiento" : "Birth month",
    day: es ? "Día de nacimiento" : "Birth day",
    year: es ? "Año de nacimiento" : "Birth year",
    sex: es ? "Sexo asignado al nacer" : "Sex assigned at birth",
    female: es ? "Femenino" : "Female",
    male: es ? "Masculino" : "Male",
    email: es ? "Correo electrónico" : "Email",
    phone: es ? "Teléfono" : "Phone",
    testType: es ? "Tipo de prueba" : "Test type",
    testTypeHelp: es ? "Seleccione una." : "Select one.",
    otherSpecify: es ? "Otro (especifique)" : "Other (specify)",
    optionalHeading: es ? "Opciones voluntarias. Marque una casilla solo si está de acuerdo." : "Optional. Check a box only if you agree.",
    requiredHeading: es ? "Marque cada casilla para continuar." : "Check each box to continue.",
    guardianTitle: es ? "Padre, madre o tutor" : "Parent or guardian",
    guardianBody: es ? "Esta persona es menor de 18 años. Un padre, madre o tutor debe firmar." : "This person is under 18. A parent or guardian must sign.",
    signsSelf: es ? "Esta persona tiene 18 años o más y firma por sí misma." : "This person is 18 or older and signs for themselves.",
    guardianName: es ? "Nombre del padre, madre o tutor" : "Parent or guardian full name",
    relationship: es ? "Relación con el participante" : "Relationship to the participant",
    signTitle: es ? "Firme en el recuadro" : "Sign in the box",
    yourSignature: es ? "Su firma" : "Your signature",
    guardianSign: es ? "Firma del padre, madre o tutor" : "Parent or guardian signature",
    scrollHint: es ? "Desplácese hasta el final para continuar." : "Scroll to the bottom to continue.",
    checkBoxes: es ? "Marque cada casilla al final para continuar." : "Check each box at the bottom to continue.",
    stillMissing: es ? "Falta algo en este formulario." : "Something on this form is still missing.",
    missingTest: es ? "Seleccione el tipo de prueba." : "Select a test type.",
    missingName: es ? "Escriba el nombre completo." : "Enter the full name.",
    missingSex: es ? "Elija el sexo asignado al nacer." : "Choose sex assigned at birth.",
    missingMonth: es ? "Elija el mes de nacimiento." : "Choose a birth month.",
    missingDay: es ? "Elija el día de nacimiento." : "Choose a birth day.",
    missingYear: es ? "Elija el año de nacimiento." : "Choose a birth year.",
    missingGuardian: es ? "Escriba el nombre del tutor y su relación." : "Enter the parent or guardian's name and relationship.",
    personOf: (index, total) => (es ? `Persona ${index} de ${total}` : `Person ${index} of ${total}`),
    collectorTitle: es ? "Testigo / recolector de la muestra" : "Witness / sample collector",
    collectorBody: es ? "Esta persona firma al final, después de todos los demás." : "This person signs last, after everyone else.",
    reviewTitle: es ? "Revise quién firmó" : "Review who signed",
    guardianFor: es ? "Tutor de" : "Guardian for",
    choose: es ? "Elija" : "Choose",
    search: es ? "Buscar cliente" : "Find a customer",
    searchHelp: es ? "Escriba un nombre, correo, teléfono o código." : "Type a name, email, phone, or code.",
    pinSet: es ? "Cree un código de 4 a 8 dígitos para salir de la tableta." : "Create a 4 to 8 digit code to leave the tablet.",
    pinAgain: es ? "Escríbalo otra vez" : "Enter it again",
    savePin: es ? "Guardar código" : "Save code",
    pinMismatch: es ? "Los códigos no coinciden." : "Those codes do not match.",
    noMatches: es ? "No hay coincidencias." : "No matches.",
  };
}

export function thankYouCopy(language, emailOnFile) {
  if (language === "es") {
    return {
      heading: "Gracias por elegir Mile High DNA Testing.",
      saved: "Su consentimiento quedó guardado. El personal continuará desde aquí.",
      email: emailOnFile ? "Sus resultados se enviarán al correo que tenemos registrado." : "",
      phone: "(720) 900-9342",
      address: "975 N. Lincoln Street Suite 205 C, Denver, CO",
      done: "Listo",
    };
  }
  return {
    heading: "Thank you for choosing Mile High DNA Testing.",
    saved: "Your consent is saved. Our staff will take it from here.",
    email: emailOnFile ? "Your results will be sent to the email address on file." : "",
    phone: "(720) 900-9342",
    address: "975 N. Lincoln Street Suite 205 C, Denver, CO",
    done: "Done",
  };
}

export function keepDay(year, month, day) {
  if (!day) return "";
  const max = daysInMonth(year, month);
  const value = Number(day);
  if (value < 1 || value > max) return "";
  return String(value).padStart(2, "0");
}

export function detailsMissing(person, options = {}) {
  if (options.askTestType && (!options.testType || (options.testType === "other" && !String(options.testTypeOther || "").trim()))) {
    return "test";
  }
  if (!String(person?.printedName || "").trim()) return "name";
  if (!person?.biologicalSex) return "sex";
  if (!person?.month) return "month";
  if (!person?.year) return "year";
  if (!dobFromParts(person?.year, person?.month, person?.day)) return "day";
  if (options.guardian) {
    if (!String(person?.guardianName || "").trim() || !String(person?.guardianRelationship || "").trim()) return "guardian";
  }
  return "";
}

export function firstDetailsGap(people, options = {}) {
  if (options.askTestType && (!options.testType || (options.testType === "other" && !String(options.testTypeOther || "").trim()))) {
    return "test";
  }
  for (let index = 0; index < (people || []).length; index += 1) {
    const person = people[index];
    const guardian = options.guardianFor ? options.guardianFor(person) === true : false;
    const gap = detailsMissing(person, { guardian });
    if (gap) return `${index}-${gap}`;
  }
  return "";
}

export function buildKioskSteps() {
  return [
    { id: "welcome", kind: "welcome" },
    { id: "read", kind: "read" },
    { id: "details", kind: "details" },
    { id: "sign", kind: "sign" },
    { id: "thanks", kind: "thanks" },
  ];
}

export function withGuardianSteps(steps, index, cursor) {
  if (steps.some((item) => item.kind === "guardian" && item.index === index)) return steps;
  const extra = [
    { id: `guardian-${index}`, kind: "guardian", index },
    { id: `guardian-acks-${index}`, kind: "acks", index, role: "guardian" },
    { id: `guardian-sign-${index}`, kind: "sign", index, role: "guardian" },
  ];
  const next = steps.slice();
  next.splice(cursor + 1, 0, ...extra);
  return next;
}

export function withoutGuardianSteps(steps, index) {
  return steps.filter((item) => !(item.index === index && (item.kind === "guardian" || item.role === "guardian")));
}

export function customerSafeText(copy) {
  const text = `${copy.heading} ${copy.saved} ${copy.email} ${copy.done}`.toLowerCase();
  return !text.includes("customer code")
    && !text.includes("código de cliente")
    && !text.includes("admin")
    && !text.includes("link")
    && !text.includes("enlace");
}
