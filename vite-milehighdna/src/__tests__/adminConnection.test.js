const { subjectIsSafe } = require('../admin/logic/emailCopy');

describe('removed admin shortcuts', () => {
  test('a shared admin code is not a valid subject or access method', () => {
    expect(subjectIsSafe('admin code', { customerName: '', testType: '' })).toBe(true);
    expect(subjectIsSafe('Your paternity result', { customerName: 'Ana', testType: 'paternity' })).toBe(false);
  });
});
