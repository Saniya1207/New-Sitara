/**
 * Screen 1: Admin Login (FR-1, FR-2, FR-3).
 * No sign-up screen exists. Single admin account.
 */
import { el, clearEl } from '../utils/dom.js';
import { createLogo } from '../components/logo.js';
import { attachFiligreeCorners } from '../components/filigree.js';
import { loginAdmin, resetAdminPassword, friendlyAuthError } from '../auth.js';
import { isFirebaseConfigured } from '../firebase.js';
import { showToast } from '../components/toast.js';

export function renderLoginPage(root) {
  clearEl(root);

  const emailInput = el('input', {
    type: 'email',
    className: 'input',
    placeholder: 'Admin email',
    autocomplete: 'username',
    required: true,
  });

  const passwordInput = el('input', {
    type: 'password',
    className: 'input',
    placeholder: 'Password',
    autocomplete: 'current-password',
    required: true,
  });

  const rememberCheck = el('input', { type: 'checkbox', checked: true });
  const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary', style: 'width:100%;' }, 'Login');
  const errorBox = el('div', { className: 'text-bad hidden', style: 'font-size:0.88rem;text-align:center;' });

  const configWarn = !isFirebaseConfigured()
    ? el('div', { className: 'banner banner-danger', style: 'margin-bottom:14px;font-size:0.84rem;' },
        'Firebase config is not set yet. Update public/js/firebase.js with your project keys (see README.md).')
    : null;

  const form = el(
    'form',
    {
      style: 'display:flex;flex-direction:column;gap:14px;margin-top:18px;',
      onSubmit: async (e) => {
        e.preventDefault();
        errorBox.classList.add('hidden');
        if (!emailInput.value.trim() || !passwordInput.value) {
          errorBox.textContent = 'Please enter email and password.';
          errorBox.classList.remove('hidden');
          return;
        }
        submitBtn.disabled = true;
        submitBtn.textContent = 'Signing in…';
        try {
          await loginAdmin(emailInput.value, passwordInput.value, rememberCheck.checked);
        } catch (err) {
          errorBox.textContent = friendlyAuthError(err);
          errorBox.classList.remove('hidden');
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Login';
        }
      },
    },
    [
      el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Email'), emailInput]),
      el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Password'), passwordInput]),
      el('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:0.86rem;' }, [
        el('label', { style: 'display:inline-flex;align-items:center;gap:6px;cursor:pointer;' }, [
          rememberCheck,
          el('span', {}, 'Remember me (30 days)'),
        ]),
        el(
          'button',
          {
            type: 'button',
            className: 'text-gold',
            onClick: async () => {
              const email = emailInput.value.trim();
              if (!email) {
                showToast('Enter your admin email first, then tap Forgot Password.', 'error');
                return;
              }
              try {
                await resetAdminPassword(email);
                showToast('Password reset email sent. Check your inbox.', 'success', 5000);
              } catch (err) {
                showToast(friendlyAuthError(err), 'error');
              }
            },
          },
          'Forgot Password?'
        ),
      ]),
      errorBox,
      submitBtn,
    ]
  );

  const card = el('div', { className: 'card login-card' }, [
    el('div', { style: 'display:flex;justify-content:center;margin-bottom:14px;' }, createLogo({ size: 'large' })),
    el('h1', { className: 'text-center', style: 'margin:0 0 4px;font-size:1.15rem;color:var(--gold-light);' }, 'Admin Login'),
    configWarn,
    form,
    el('div', { className: 'text-center text-muted', style: 'margin-top:18px;font-size:0.78rem;' }, '© New Sitara Restaurant & Caterers'),
  ]);

  attachFiligreeCorners(card);
  root.appendChild(el('main', { className: 'login-screen' }, card));
}
