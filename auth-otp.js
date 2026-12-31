(()=> {
  const $ = selector => document.querySelector(selector);
  const form = $('#authForm');
  const account = $('#account');
  const recoveryPanel = $('#authRecovery');
  const recoveryForm = $('#recoveryForm');
  let authClient;
  let initPromise;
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
  function showRecovery() {
    form.hidden = true;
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
        redirectTo: 'https://gogosqeeze515.github.io/nova-first/'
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

  account.addEventListener('close', () => {
    recoveryPanel.hidden = true;
    recoveryForm.reset();
    form.hidden = false;
    $('#switch').hidden = false;
  });
})();