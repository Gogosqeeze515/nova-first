(()=> {
  const $ = selector => document.querySelector(selector);
  const form = $('#authForm');
  const account = $('#account');
  const otpPanel = $('#authOtp');
  const recoveryPanel = $('#authRecovery');
  const recoveryForm = $('#recoveryForm');
  const otpForm = $('#otpForm');
  const codeInput = $('#otpCode');
  const note = $('#otpNote');
  const resendButton = $('#resendCode');
  let authClient;
  let initPromise;
  let pendingEmail = '';
  let resendTimer = null;
  let resendSeconds = 0;
  let busy = false;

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
    resendSeconds = 60;
    resendButton.disabled = true;
    resendButton.textContent = 'Resend in 60s';
    resendTimer = setInterval(() => {
      resendSeconds -= 1;
      if (resendSeconds <= 0) stopCooldown();
      else resendButton.textContent = 'Resend in ' + resendSeconds + 's';
    }, 1000);
  }
  function showCode(email, message) {
    pendingEmail = email;
    form.hidden = true;
    $('#switch').hidden = true;
    $('#authNote').textContent = '';
    otpPanel.hidden = false;
    $('#authTitle').textContent = 'Verify your email';
    $('#otpMessage').textContent = 'Enter the six-digit code sent to ' + email + '. Check your spam or junk folder if it is not in your inbox.';
    codeInput.value = '';
    showNote(message || 'A verification request was accepted. Enter the six-digit code from the email.');
    startCooldown();
    codeInput.focus();
  }
  async function init() {
    if (authClient) return authClient;
    if (window.REEPD_AUTH) {
      authClient = { auth: window.REEPD_AUTH };
      return authClient;
    }
    if (initPromise) return initPromise;
    initPromise = (async () => {
      const { url, key } = window.REEPD_SUPABASE || {};
      if (!url || !key) throw new Error('Account services are not configured yet.');
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.117.0');
      authClient = createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      authClient.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') showRecovery();
      });
      return authClient;
    })();
    try {
      return await initPromise;
    } catch (error) {
      initPromise = null;
      throw error;
    }
  }
  function setBusy(value) {
    busy = value;
    $('#verifyCode').disabled = value;
    resendButton.disabled = value || resendSeconds > 0;
  }

  function showRecovery() {
    form.hidden = true;
    otpPanel.hidden = true;
    recoveryPanel.hidden = false;
    $('#switch').hidden = true;
    $('#forgotPassword').hidden = true;
    $('#authTitle').textContent = 'Choose a new password';
    $('#authReason').textContent = 'Your password reset link has been verified.';
    $('#authNote').textContent = '';
    if (!account.open) account.showModal();
    $('#newPassword').focus();
  }

  $('#forgotPassword').addEventListener('click', async () => {
    const email = $('#email').value.trim();
    if (!email) {
      $('#authNote').textContent = 'Enter your account email first, then select Forgot password?';
      $('#email').focus();
      return;
    }
    const button = $('#forgotPassword');
    button.disabled = true;
    $('#authNote').textContent = 'Sending password reset email…';
    try {
      const auth = await init();
      const { error } = await auth.auth.resetPasswordForEmail(email, {
        redirectTo: location.origin + location.pathname
      });
      if (error) throw error;
      $('#authNote').textContent = 'If an account exists for that email, a password reset link will arrive shortly. Check your inbox and spam folder.';
    } catch (error) {
      $('#authNote').textContent = error.message || 'Could not send a password reset email. Please try again.';
    } finally {
      button.disabled = false;
    }
  });

  recoveryForm.addEventListener('submit', async event => {
    event.preventDefault();
    const password = $('#newPassword').value;
    const confirmation = $('#confirmPassword').value;
    if (password.length < 8) {
      $('#authNote').textContent = 'Use at least 8 characters for your new password.';
      return;
    }
    if (password !== confirmation) {
      $('#authNote').textContent = 'The passwords do not match.';
      $('#confirmPassword').focus();
      return;
    }
    const submit = $('#savePassword');
    submit.disabled = true;
    $('#authNote').textContent = 'Updating your password…';
    try {
      const auth = await init();
      const { error } = await auth.auth.updateUser({ password });
      if (error) throw error;
      $('#authNote').textContent = 'Your password has been updated. Reopening Reepd…';
      location.reload();
    } catch (error) {
      $('#authNote').textContent = error.message || 'Could not update your password. Request a new reset link and try again.';
    } finally {
      submit.disabled = false;
    }
  });

  window.addEventListener('reepd-password-recovery', showRecovery);

  // Intercept registration only; the existing app handler continues to handle sign-in.
  form.addEventListener('submit', async event => {
    if ($('#authTitle').textContent !== 'Create your account') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (busy) return;
    const submit = form.querySelector('button[type="submit"],button:not([type])');
    submit.disabled = true;
    $('#authNote').textContent = 'Requesting your verification email…';
    try {
      const auth = await init();
      const email = $('#email').value.trim();
      const password = $('#password').value;
      const { data, error } = await auth.auth.signUp({ email, password });
      if (error) throw error;
      if (data.session) {
        location.reload();
        return;
      }
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error('An account may already exist for this email. Try signing in or use the password reset option.');
      }
      showCode(email, 'Supabase accepted the request. If no email arrives, the Supabase email template or SMTP delivery settings need attention.');
    } catch (error) {
      $('#authNote').textContent = error.message || 'Could not request a verification email. Please try again.';
    } finally {
      submit.disabled = false;
    }
  }, true);

  otpForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const token = codeInput.value.replace(/\D/g, '');
    if (!/^[0-9]{6}$/.test(token)) {
      showNote('Enter all six digits from the verification email.', true);
      codeInput.focus();
      return;
    }
    setBusy(true);
    showNote('Verifying your email…');
    try {
      const auth = await init();
      const { data, error } = await auth.auth.verifyOtp({
        email: pendingEmail,
        token,
        type: 'signup'
      });
      if (error) throw error;
      if (!data.session) throw new Error('The code was accepted, but no session was created. Please sign in.');
      location.reload();
    } catch (error) {
      showNote(error.message || 'That code could not be verified. Check it and try again.', true);
      codeInput.select();
    } finally {
      setBusy(false);
    }
  });

  resendButton.addEventListener('click', async () => {
    if (!pendingEmail || resendSeconds > 0 || busy) return;
    setBusy(true);
    showNote('Requesting another verification email…');
    try {
      const auth = await init();
      const { error } = await auth.auth.resend({
        type: 'signup',
        email: pendingEmail
      });
      if (error) throw error;
      showNote('Supabase accepted the resend request. Check your inbox and spam or junk folder.');
      startCooldown();
    } catch (error) {
      showNote(error.message || 'Could not resend the verification email. Please try again later.', true);
    } finally {
      setBusy(false);
    }
  });

  account.addEventListener('close', () => {
    stopCooldown();
    pendingEmail = '';
    otpPanel.hidden = true;
    recoveryPanel.hidden = true;
    recoveryForm.reset();
    form.hidden = false;
    $('#switch').hidden = false;
    busy = false;
  });
  codeInput.addEventListener('input', () => {
    codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
  });
})();