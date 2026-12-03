(() => {
  const form = document.getElementById('pending-email-resend-form');
  const statusBox = document.getElementById('pending-email-resend-status');
  if (!form || !statusBox) return;

  const button = form.querySelector('[type="submit"]');
  const csrfToken = form.elements.namedItem('token_key');
  if (!button) return;

  const originalLabel = button.textContent;

  function showStatus(message, state) {
    statusBox.textContent = message;
    statusBox.hidden = false;
    statusBox.classList.toggle('fg-danger', state === 'error');
    statusBox.classList.toggle('fg-success', state === 'success');
  }

  if (!csrfToken || !csrfToken.value.trim()) {
    showStatus('Обнови страницу, чтобы запросить письмо.', 'error');
    return;
  }

  button.disabled = false;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;

    button.disabled = true;
    button.textContent = 'Отправляем…';
    button.setAttribute('aria-busy', 'true');
    statusBox.hidden = true;
    let retryAllowed = true;

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        body: new URLSearchParams({
          token_key: csrfToken.value,
        }),
        credentials: 'same-origin',
      });
      const data = await response.json().catch(() => ({}));

      if (response.status === 202) {
        showStatus(
          'Новое письмо подтверждения запрошено. Проверь почту и папку «Спам».',
          'success'
        );
        return;
      }

      if (response.status === 401) {
        retryAllowed = false;
        window.location.replace(form.dataset.loginUrl);
        return;
      }

      if (response.status === 409 && data.detail === 'email_already_confirmed') {
        retryAllowed = false;
        showStatus(
          'Почта уже подтверждена. Нажми «Я подтвердил — войти».',
          'success'
        );
        return;
      }

      if (response.status === 409 && data.detail === 'email_not_set') {
        retryAllowed = false;
        showStatus(
          'Для аккаунта не указан email. Вернись на страницу входа.',
          'error'
        );
        return;
      }

      if (response.status === 400 || response.status === 403) {
        retryAllowed = false;
        showStatus('Не удалось проверить запрос. Обнови страницу.', 'error');
        return;
      }

      showStatus('Не удалось запросить письмо. Попробуй позже.', 'error');
    } catch {
      showStatus(
        'Не удалось связаться с сервером. Проверь соединение и попробуй ещё раз.',
        'error'
      );
    } finally {
      button.disabled = !retryAllowed;
      button.textContent = originalLabel;
      button.removeAttribute('aria-busy');
    }
  });
})();
