const { isRecoveryUrl, resetPasswordPath, resetRedirectUrl } = require('../auth/recovery');

describe('password recovery links', () => {
  test('dashboard links that land on the site root are recognized as recovery', () => {
    expect(isRecoveryUrl('https://milehighdnatesting.com/#access_token=abc&type=recovery')).toBe(true);
    expect(isRecoveryUrl('http://localhost:5173/?type=recovery&code=abc')).toBe(true);
    expect(isRecoveryUrl('http://localhost:5173/admin')).toBe(false);
  });

  test('the reset form path follows the language, and the email redirect stays on the allow-listed URL', () => {
    expect(resetPasswordPath('/')).toBe('/reset-password');
    expect(resetPasswordPath('/es/admin')).toBe('/es/restablecer-contrasena');
    expect(resetRedirectUrl('http://localhost:5173')).toBe('http://localhost:5173/reset-password');
    expect(resetRedirectUrl('https://milehighdnatesting.com')).toBe('https://milehighdnatesting.com/reset-password');
  });
});