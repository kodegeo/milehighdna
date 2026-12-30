const { readFileSync } = require('fs');
const path = require('path');
const { isUnder18 } = require('../admin/logic/age');
const { isAllowedUpload, MAX_UPLOAD_BYTES } = require('../admin/logic/files');
const { attentionFlags, isPossibleDuplicate } = require('../admin/logic/needsAttention');
const { buildResultEmail, subjectIsSafe } = require('../admin/logic/emailCopy');
const { renderConsentText, templateUsable, validateConsentSubmission } = require('../admin/logic/consent');
const { hashText } = require('../admin/logic/hashText');
const {
  customerPayload,
  dobDerivedCode,
  isDobDerivedCode,
  validateCustomerDraft,
  consentTemplateId,
} = require('../admin/logic/customerForm');
const {
  allocateCustomerCodes,
  customerSearchText,
  resultStorageName,
} = require('../admin/logic/customerCode');
const { dollarsToCents, moneyReceivedCents, paymentStanding, validatePaymentDraft } = require('../admin/logic/payments');
const { staffErrorMessage } = require('../admin/logic/staffError');
const { hashPin, pinIsValid, verifyPin } = require('../admin/logic/kioskPin');
const { signKioskToken, tokenAllows, verifyKioskToken } = require('../admin/logic/kioskToken');
const {
  acksComplete,
  buildKioskSteps,
  detailsMissing,
  firstDetailsGap,
  customerSafeText,
  dobFromParts,
  stripSignatures,
  THANK_YOU_MS,
  WELCOME_IDLE_MS,
  FORM_IDLE_MS,
  thankYouCopy,
  withGuardianSteps,
} = require('../admin/logic/kioskFlow');

const formsDir = path.resolve(__dirname, '../forms');
const loadForm = (name) => JSON.parse(readFileSync(path.join(formsDir, name), 'utf8'));

describe('staff admin rules', () => {
  test('the 18th birthday in Denver is not under 18', () => {
    const morningInDenver = new Date('2026-12-09T18:00:00Z');
    expect(isUnder18('2008-12-09', morningInDenver)).toBe(false);
    expect(isUnder18('2008-12-10', morningInDenver)).toBe(true);
    const stillPreviousEvening = new Date('2026-12-09T06:00:00Z');
    expect(isUnder18('2008-12-09', stillPreviousEvening)).toBe(true);
  });

  test('uploads allow pdf and images up to 20 MB and reject other types', () => {
    expect(isAllowedUpload('application/pdf', 100)).toBeNull();
    expect(isAllowedUpload('image/heic', 100)).toBe('file_type');
    expect(isAllowedUpload('application/pdf', MAX_UPLOAD_BYTES + 1)).toBe('file_too_large');
  });

  test('needs-attention flags missing codes, missing birth date, and duplicates', () => {
    const directory = [
      { id: 1, first_name: 'Ana', last_name: 'Lopez', email: 'ana@example.com', date_of_birth: '1990-01-02', customer_code: 'A', access_code: 'B' },
      { id: 2, first_name: 'Ana', last_name: 'Lopez', email: 'other@example.com', date_of_birth: '1990-01-02', customer_code: '', access_code: '' },
    ];
    expect(isPossibleDuplicate(directory[0], directory[1])).toBe(true);
    expect(attentionFlags(directory[1], directory)).toEqual(['missing_code', 'possible_duplicate']);
    expect(attentionFlags({ ...directory[0], date_of_birth: '' }, directory)).toContain('missing_dob');
  });

  test('result email subject leaves out the name, test type, and result', () => {
    const message = buildResultEmail({
      language: 'en',
      customerName: 'Ana Lopez',
      link: 'https://example.test/file',
      expiresOn: 'Dec 16, 2026',
    });
    expect(subjectIsSafe(message.subject, { customerName: 'Ana Lopez', testType: 'Paternity' })).toBe(true);
    expect(message.text).toContain('Ana Lopez');
    expect(message.text).toContain('https://example.test/file');
    expect(message.subject.toLowerCase()).not.toContain('ana');
    expect(message.subject.toLowerCase()).not.toContain('paternity');

    const spanish = buildResultEmail({
      language: 'es',
      customerName: 'Ana Lopez',
      link: 'https://example.test/file',
      expiresOn: '16 dic 2026',
    });
    expect(subjectIsSafe(spanish.subject, { customerName: 'Ana Lopez', testType: 'Paternidad' })).toBe(true);
    expect(spanish.text.startsWith('Hola Ana Lopez')).toBe(true);
  });

  test('consent templates use the signed informed-consent documents', () => {
    const english = loadForm('standard-en.json');
    const spanish = loadForm('standard-es.json');
    const children = loadForm('children-es.json');
    expect(templateUsable(english)).toBeNull();
    expect(templateUsable(spanish)).toBeNull();
    expect(templateUsable(children)).toBeNull();
    expect(english.version).toBe("2026-09-06");
    expect(spanish.version).toBe("2026-03-28");
    expect(loadForm("children-en.json").version).toBe("2026-09-06");
    expect(loadForm("children-es.json").version).toBe("2026-03-28");
    expect(english.sections.map((section) => section.id)).toContain('fees-table');
    expect(english.sections.find((section) => section.id === 'fees').body).toMatch(/All purchases for DNA testing services are considered final/);
    expect(english.sections.find((section) => section.id === 'fees-table').body).toContain('1799');
    expect(english.sections.find((section) => section.id === 'fees-table').body).not.toContain('Section 9:');
    expect(spanish.sections.find((section) => section.id === 'fees-table').body).toContain('Paternidad Estándar');
    expect(english.acknowledgments.find((item) => item.id === 'read_form').required).toBe(true);
    expect(english.acknowledgments.find((item) => item.id === 'qc_research').required).toBe(false);
    expect(english.acknowledgments.find((item) => item.id === 'minor_chain')).toBeTruthy();
    expect(spanish.acknowledgments.find((item) => item.id === 'minor_chain')).toBeUndefined();
    expect(children.acknowledgments.find((item) => item.id === 'consent_sample').text).toMatch(/Consiento voluntariamente/);
    const migration = readFileSync(path.join(__dirname, '../../supabase/migrations/20261209140000_14_consent_template_version_text.sql'), 'utf8');
    expect(migration).toContain('alter column template_version type text using template_version::text');
  });

  test('staff see a plain message when saving a consent fails', () => {
    const logged = [];
    const original = console.error;
    console.error = (...args) => logged.push(args.join(' '));
    const shown = staffErrorMessage({
      code: 'consent_save_failed',
      detail: 'invalid input syntax for type integer: "2026-09-06"',
    }, {
      consent_save_failed: 'The consent form could not be saved. Try again in a moment.',
      request_failed: 'The request failed.',
    });
    console.error = original;
    expect(shown).toBe('The consent form could not be saved. Try again in a moment.');
    expect(shown).not.toContain('integer');
    expect(logged.join(' ')).toContain('invalid input syntax');
  });

  test('a minor cannot submit without a guardian, and the text hash is stable', () => {
    const template = loadForm('children-en.json');
    const now = new Date('2026-12-09T18:00:00Z');
    const required = Object.fromEntries(
      template.acknowledgments.filter((item) => item.required).map((item) => [item.id, true]),
    );
    const minor = {
      role: 'participant',
      subjectKey: 'child',
      printedName: 'Child Example',
      dateOfBirth: '2015-01-01',
      biologicalSex: 'female',
      acknowledgments: required,
      signaturePng: 'data:image/png;base64,aGk=',
    };
    const guardian = {
      role: 'guardian',
      forSubjectKey: 'child',
      printedName: 'Parent Example',
      relationship: 'parent',
      acknowledgments: required,
      signaturePng: 'data:image/png;base64,aGk=',
    };
    const collector = {
      role: 'collector',
      printedName: 'Staff Example',
      acknowledgments: {},
      signaturePng: 'data:image/png;base64,aGk=',
    };
    expect(validateConsentSubmission(template, [minor, collector], now)).toContain('guardian_required:0');
    const childSignsByGuardian = [{ ...minor, signaturePng: '' }, guardian, collector];
    expect(validateConsentSubmission(template, childSignsByGuardian, now)).toEqual([]);
    const adult = { ...minor, dateOfBirth: '1990-01-01', subjectKey: 'adult', printedName: 'Adult Example' };
    expect(validateConsentSubmission(template, [adult, collector], now)).toEqual([]);
    const complete = [minor, guardian, collector];
    expect(validateConsentSubmission(template, complete, now)).toEqual([]);
    const text = renderConsentText(template, complete);
    expect(text).toContain('version: 2026-09-06');
    expect(text).not.toContain('pending_attorney_review');
    expect(renderConsentText(template, complete, { testType: 'Paternity' })).toContain('test type: Paternity');
    expect(hashText(text)).toBe(hashText(text));
    expect(hashText(text)).toHaveLength(64);
  });

  test('new customer codes are sequential, unique, and not taken from personal details', () => {
    const { readFileSync } = require('fs');
    const codes = allocateCustomerCodes(2026, 3);
    expect(codes).toEqual(['MH-2026-0001', 'MH-2026-0002', 'MH-2026-0003']);
    expect(new Set(codes).size).toBe(3);
    expect(codes.join(' ')).not.toMatch(/lopez|1990-01-01|555/);

    const migration = readFileSync(
      path.join(__dirname, '../../supabase/migrations/20261209122000_12_customer_code_sequence.sql'),
      'utf8'
    );
    expect(migration).toMatch(/add constraint customerdb_customer_code_key unique \(customer_code\)/);
    expect(migration).toMatch(/lpad\(issued::text, 4, '0'\)/);
    expect(migration).not.toMatch(/update\s+public\.customerdb\s+set\s+customer_code/i);
    expect(migration).not.toMatch(/set\s+external_case_number\s*=/i);
    expect(migration).toMatch(/existing_codes_outside_new_format/);

    const draft = {
      first_name: 'ZZ',
      last_name: 'Test',
      participant_count: 1,
      date_of_birth: '1990-01-01',
      customer_code: '990-01-01',
      external_case_number: 'DDC-100',
    };
    expect(customerPayload(draft, { mode: 'create' }).customer_code).toBeUndefined();
    expect(customerPayload(draft, { mode: 'create' }).external_case_number).toBe('DDC-100');
    expect(validateCustomerDraft(draft, { mode: 'update' }).map((item) => item.code)).toContain('customer_code_from_dob');
    expect(dobDerivedCode('1990-01-01')).toBe('990-01-01');
    expect(isDobDerivedCode('990-01-01', '1990-01-01')).toBe(true);
    expect(consentTemplateId(1, 'es')).toBe('standard-es');
    expect(consentTemplateId(3, 'en')).toBe('children-en');
  });

  test('search finds an external case number and result names omit personal details', () => {
    const customer = {
      first_name: 'Ana',
      last_name: 'Lopez',
      email: 'ana@example.com',
      phone: '555-0100',
      customer_code: 'TEST0001',
      external_case_number: 'DDC-4481',
      access_code: 'hidden-access-code',
      date_of_birth: '1990-01-01',
    };
    expect(customerSearchText(customer).includes('ddc-4481')).toBe(true);
    expect(customerSearchText(customer).includes('test0001')).toBe(true);
    expect(customerSearchText(customer).includes('hidden-access-code')).toBe(false);

    const fileName = resultStorageName({
      customerCode: 'MH-2026-0001',
      testType: 'Paternity',
      stamp: '20261209',
      documentId: 'abc',
    });
    expect(fileName).toBe('MH-2026-0001_paternity_20261209_abc.pdf');
    expect(fileName.toLowerCase()).not.toContain('lopez');
    expect(fileName).not.toContain('19900101');
    expect(resultStorageName({
      customerCode: 'TEST0001',
      testType: 'legal',
      stamp: '20261209',
      documentId: 'abc',
      version: 2,
    })).toBe('TEST0001_legal_20261209_abc_v2.pdf');
  });

  test('payment standing comes from the payment rows', () => {
    expect(paymentStanding([])).toBe('unpaid');
    expect(paymentStanding([{ status: 'refunded' }])).toBe('unpaid');
    expect(paymentStanding([{ status: 'paid' }])).toBe('paid');
    expect(paymentStanding([{ status: 'paid' }, { status: 'partial' }])).toBe('partial');
    expect(moneyReceivedCents([{ status: 'partial', amount_cents: 5000 }, { status: 'paid', amount_cents: 15000 }, { status: 'refunded', amount_cents: 2000 }])).toBe(18000);
    expect(dollarsToCents('150.00').cents).toBe(15000);
    expect(dollarsToCents('TEST').error).toBe('amount_invalid');
    expect(validatePaymentDraft({ amount: '10', method: 'cash', status: 'paid' }).errors).toEqual([]);
  });

  test('a kiosk token lasts 15 minutes and cannot open another customer', () => {
    const secret = 'test-kiosk-secret';
    const token = signKioskToken({
      consentId: 'consent-a',
      customerId: 'customer-a',
      staffUserId: 'staff-a',
    }, secret, 1_000);
    const checked = verifyKioskToken(token, secret, 1_000 + 14 * 60 * 1000);
    expect(checked.token.consentId).toBe('consent-a');
    expect(tokenAllows(checked.token, { customerId: 'customer-a', consentId: 'consent-a' })).toBe(true);
    expect(tokenAllows(checked.token, { customerId: 'customer-b' })).toBe(false);
    expect(tokenAllows(checked.token, { consentId: 'consent-b' })).toBe(false);
    expect(verifyKioskToken(token, secret, 1_000 + 16 * 60 * 1000).error).toBe('token_expired');
    expect(verifyKioskToken(`${token}x`, secret, 1_000).error).toBe('token_invalid');
    expect(verifyKioskToken(token, 'other-secret', 1_000).error).toBe('token_invalid');
  });

  test('the staff PIN is stored hashed and the thank-you page stays customer facing', () => {
    expect(pinIsValid('123')).toBe(false);
    expect(pinIsValid('1234')).toBe(true);
    const stored = hashPin('2468');
    expect(stored.startsWith('scrypt$')).toBe(true);
    expect(stored.includes('2468')).toBe(false);
    expect(verifyPin('2468', stored)).toBe(true);
    expect(verifyPin('2469', stored)).toBe(false);

    const english = thankYouCopy('en', true);
    const spanish = thankYouCopy('es', false);
    expect(english.heading).toBe('Thank you for choosing Mile High DNA Testing.');
    expect(english.saved).toMatch(/saved/i);
    expect(english.email).toMatch(/email address on file/i);
    expect(english.email.toLowerCase()).not.toContain('link');
    expect(spanish.heading).toBe('Gracias por elegir Mile High DNA Testing.');
    expect(spanish.email).toBe('');
    expect(customerSafeText(english)).toBe(true);
    expect(customerSafeText(spanish)).toBe(true);
    expect(`${english.phone} ${english.address}`).toContain('(720) 900-9342');
    expect(english.address).toContain('975 N. Lincoln Street Suite 205 C, Denver, CO');
    expect(THANK_YOU_MS).toBe(60 * 1000);
    expect(WELCOME_IDLE_MS).toBe(2 * 60 * 1000);
    expect(FORM_IDLE_MS).toBe(5 * 60 * 1000);
  });

  test('consent steps require every acknowledgment and drop the signature from a draft', () => {
    const template = loadForm('standard-en.json');
    const required = Object.fromEntries(template.acknowledgments.filter((item) => item.required).map((item) => [item.id, true]));
    expect(acksComplete(template.acknowledgments, { read_form: true })).toBe(false);
    expect(acksComplete(template.acknowledgments, required)).toBe(true);

    const one = buildKioskSteps(template, 1);
    const three = buildKioskSteps(loadForm('children-en.json'), 3);
    expect(one.map((step) => step.kind)).toEqual(['welcome', 'read', 'details', 'sign', 'thanks']);
    expect(three.map((step) => step.kind)).toEqual(one.map((step) => step.kind));
    expect(one.filter((step) => step.kind === 'section')).toHaveLength(0);
    expect(one[one.length - 1].kind).toBe('thanks');
    const detailsAt = one.findIndex((step) => step.kind === 'details');
    const withGuardian = withGuardianSteps(one, 0, detailsAt);
    expect(withGuardian[detailsAt + 1].kind).toBe('guardian');
    const typed = { printedName: 'Test Name', biologicalSex: 'male', month: '09', year: '1993', day: '' };
    expect(detailsMissing(typed)).toBe('day');
    expect(detailsMissing({ ...typed, day: '06' })).toBe('');
    expect(firstDetailsGap([typed])).toBe('0-day');
    expect(firstDetailsGap([{ ...typed, day: '06' }])).toBe('');

    const draft = stripSignatures([{ printedName: 'Ana', signaturePng: 'data:image/png;base64,abc', guardianSignature: 'data:image/png;base64,def' }]);
    expect(draft[0].signaturePng).toBe('');
    expect(draft[0].guardianSignature).toBe('');
    expect(dobFromParts('2024', '02', '31')).toBe('');
    expect(dobFromParts('2024', '02', '29')).toBe('2024-02-29');

    const migration = readFileSync(path.join(__dirname, '../../supabase/migrations/20261209123000_13_kiosk_pin_and_drafts.sql'), 'utf8');
    expect(migration).toContain("old.status = 'draft'");
    expect(migration).toContain('Signed consents cannot be deleted');
    expect(migration).toContain('kiosk_pin_hash');
    expect(migration).not.toMatch(/^delete from public\.consent_forms/im);
  });
});
