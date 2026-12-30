(()=> {
  const $ = selector => document.querySelector(selector);
  const form = $('#authForm');
  const account = $('#account');
  const otpPanel = $('#authOtp');
  const otpForm = $('#otpForm');
  const codeInput = $('#otpCode');
  const note = $('#otpNote');
  const resendButton = $('#resendCode');
  let authClient;
  let pendingEmail = '';
  let resendTimer = null;
  let resendSeconds = 0;

  function showNote(message, error = false) {
    note.textContent = message;
    note.style.color = error ? '#ffb4bd' : '';
  }
  function stopCooldown() {
    if (resendTimer) clearInterval(resendTimer);
    resendTimer = null;
    resendSeconds = 0;
    resendButton.disabled = false;
    resendButton.textContent = 'Resend code';
  }
  function startCooldown() {
    stopCooldown();
    resendSeconds = 30;
    resendButton.disabled = true;
    resendButton.textContent = 'Resend in 30s';
    resendTimer = setInterval(() => {
      resendSeconds -= 1;
      if (resendSeconds <= 0) {
        stopCooldown();
      } else {
        resendButton.textContent = 'Resend in ' + resendSeconds + 's';
      }
    }, 1000);
  }
  function showCode(email) {
    pendingEmail = email;
    form.hidden = true;
    $('#switch').hidden = true;
    $('#authNote').textContent = '';
    otpPanel.hidden = false;
    $('#authTitle').textContent = 'Verify your email';
    $('#otpMessage').textContent = 'Enter the six-digit code sent to ' + email + '.';
    codeInput.value = '';
    showNote('The code expires according to the email verification settings.');
    startCooldown();
    codeInput.focus();
  }
  function returnToSignup() {
    otpPanel.hidden = true;
    form.hidden = false;
    $('#switch').hidden = false;
    stopCooldown();
    pendingEmail = '';
    codeInput.value = '';
    showNote('');
  }
  async function init() {
    const { url, key } = window.REEPD_SUPABASE || {};
    if (!url || !key) return;
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.117.0');
    authClient = createClient(url, key);
  }

  // Capture the sign-up submit before the existing sign-in handler.
  form.addEventListener('submit', async event => {
    if ($('#authTitle').textContent !== 'Create your account') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const submit = form.querySelector('button[type="submit"],button:not([type])');
    submit.disabled = true;
    $('#authNote').textContent = 'Sending your verification code…';
    try {
      await init();
      if (!authClient) throw new Error('Account services are not configured yet.');
      const email = $('#email').value.trim();
      const password = $('#password').value;
      const { data, error } = await authClient.auth.signUp({ email, password });
      if (error) throw error;
      if (data.session) {
        location.reload();
        return;
      }
      showCode(email);
    } catch (error) {
      $('#authNote').textContent = error.message || 'Could not send the verification code. Please try again.';
    } finally {
      submit.disabled = false;
    }
  }, true);

  otpForm.addEventListener('submit', async event => {
    event.preventDefault();
    const token = codeInput.value.replace(/\D/g, '');
    if (!/^[0-9]{6}$/.test(token)) {
      showNote('Enter all six digits from the email.', true);
      codeInput.focus();
      return;
    }
    const button = $('#verifyCode');
    button.disabled = true;
    showNote('Verifying your email…');
    try {
      await init();
      const { data, error } = await authClient.auth.verifyOtp({
        email: pendingEmail,
        token,
        type: 'signup'
      });
      if (error) throw error;
      if (!data.session) throw new Error('Email verified, but a session was not created. Please sign in.');
      location.reload();
    } catch (error) {
      showNote(error.message || 'That code could not be verified. Check it and try again.', true);
      codeInput.select();
    } finally {
      button.disabled = false;
    }
  });

  resendButton.addEventListener('click', async () => {
    if (!pendingEmail || resendButton.disabled) return;
    resendButton.disabled = true;
    showNote('Sending a new code…');
    try {
      await init();
      const { error } = await authClient.auth.resend({
        type: 'signup',
        email: pendingEmail
      });
      if (error) throw error;
      showNote('A new verification code has been sent.');
      startCooldown();
    } catch (error) {
      showNote(error.message || 'Could not resend the code. Please try again.', true);
      resendButton.disabled = false;
      resendButton.textContent = 'Resend code';
    }
  });

  $('#switch').addEventListener('click', returnToSignup);
  account.addEventListener('close', () => {
    stopCooldown();
    pendingEmail = '';
    otpPanel.hidden = true;
    form.hidden = false;
    $('#switch').hidden = false;
  });
  codeInput.addEventListener('input', () => {
    codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
  });
})();