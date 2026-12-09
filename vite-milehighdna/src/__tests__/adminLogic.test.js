const { readFileSync } = require('fs');
const path = require('path');
const { isUnder18 } = require('../admin/logic/age');
const { isAllowedUpload, MAX_UPLOAD_BYTES } = require('../admin/logic/files');
const { attentionFlags, isPossibleDuplicate } = require('../admin/logic/needsAttention');
const { buildResultEmail, subjectIsSafe } = require('../admin/logic/emailCopy');
const { renderConsentText, templateUsable, validateConsentSubmission } = require('../admin/logic/consent');
const { hashText } = require('../admin/logic/hashText');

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

  test('consent templates include the email acknowledgment and block the Spanish multi-party placeholder', () => {
    ['standard-en.json', 'children-en.json', 'standard-es.json'].forEach((name) => {
      const template = loadForm(name);
      const emailAck = template.acknowledgments.find((item) => item.id === 'email_results');
      expect(emailAck.pendingAttorneyReview).toBe(true);
      expect(emailAck.text.toLowerCase()).toMatch(/email|correo/);
      expect(templateUsable(template)).toBeNull();
    });
    expect(templateUsable(loadForm('children-es.json'))).toBe('template_unavailable');
  });

  test('a minor cannot submit without a guardian, and the text hash is stable', () => {
    const template = loadForm('children-en.json');
    const now = new Date('2026-12-09T18:00:00Z');
    const minor = {
      role: 'participant',
      subjectKey: 'child',
      printedName: 'Child Example',
      dateOfBirth: '2015-01-01',
      biologicalSex: 'unspecified',
      acknowledgments: { identity_correct: true, email_results: true },
      signaturePng: 'data:image/png;base64,aGk=',
    };
    const guardian = {
      role: 'guardian',
      forSubjectKey: 'child',
      printedName: 'Parent Example',
      acknowledgments: { identity_correct: true, email_results: true },
      signaturePng: 'data:image/png;base64,aGk=',
    };
    const collector = {
      role: 'collector',
      printedName: 'Staff Example',
      acknowledgments: { witnessed: true },
      signaturePng: 'data:image/png;base64,aGk=',
    };
    expect(validateConsentSubmission(template, [minor, collector], now)).toContain('guardian_required:0');
    const complete = [minor, guardian, collector];
    expect(validateConsentSubmission(template, complete, now)).toEqual([]);
    const text = renderConsentText(template, complete);
    expect(text).toContain('version: 1');
    expect(text).toContain('pending_attorney_review');
    expect(hashText(text)).toBe(hashText(text));
    expect(hashText(text)).toHaveLength(64);
  });
});
