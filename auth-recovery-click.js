(() => {
  const status = message => {
    const node = document.getElementById('authNote');
    if (node) node.textContent = message;
  };

  // Capture the click at document level so recovery still works if another
  // authentication script fails to initialise its own button listener.
  document.addEventListener('click', async event => {
    const button = event.target.closest('#forgotPassword');
    if (!button) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const emailField = document.getElementById('email');
    const email = emailField?.value.trim();
    if (!email) {
      status('Enter your account email first, then select Forgot password?');
      emailField?.focus();
      return;
    }

    button.disabled = true;
    status('Connecting to account services…');
    try {
      if (window.REEPD_AUTH_READY) await window.REEPD_AUTH_READY;
      const auth = window.REEPD_AUTH;
      if (!auth || typeof auth.resetPasswordForEmail !== 'function') {
        const detail = window.REEPD_AUTH_ERROR?.message;
        throw new Error(detail ? `Account services could not initialise: ${detail}` : 'Account services are unavailable. Please reload Reepd and try again.');
      }
      status('Sending password reset email…');
      const { error } = await auth.resetPasswordForEmail(email, {
        redirectTo: 'https://gogosqeeze515.github.io/nova-first/'
      });
      if (error) throw error;
      status('If an account exists for that email, a password reset link will arrive shortly. Check your inbox and spam folder.');
    } catch (error) {
      status(error?.message || 'Could not send a password reset email. Please try again.');
    } finally {
      button.disabled = false;
    }
  }, true);
})();