(() => {
  const credentialsForm = document.getElementById('credentials-form');
  let notice = null;

  if (credentialsForm) {
    const key =
      'email-confirmation-notice:' + credentialsForm.dataset.userId;
    try {
      notice = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
    } catch {
      // Confirmation and resend work even when browser storage is unavailable.
    }
  }

  const form = document.getElementById('resend-email-confirmation-form');
  const statusBox = document.getElementById('email-confirmation-status');
  if (!form || !statusBox) return;

  const button = form.querySelector('[type="submit"]');
  const originalLabel = button.textContent;

  function showStatus(message, state) {
    statusBox.textContent = message;
    statusBox.hidden = false;
    statusBox.classList.toggle('fg-danger', state === 'error');
    statusBox.classList.toggle('fg-success', state === 'success');
    statusBox.classList.toggle('fg-emphasis-accent', state === 'warning');
  }

  if (notice === 'queued') {
    showStatus(
      'Email и пароль сохранены. Подтверди адрес по ссылке из письма.',
      'success'
    );
  } else if (notice === 'unconfirmed') {
    showStatus(
      'Email и пароль сохранены. Если письма нет, нажми «Отправить письмо ещё раз».',
      'warning'
    );
  }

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
        body: new FormData(form),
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

      if (
        response.status === 409 &&
        ['email_not_set', 'email_already_confirmed'].includes(data.detail)
      ) {
        retryAllowed = false;
        window.location.reload();
        return;
      }

      if (response.status === 401 || response.status === 403) {
        retryAllowed = false;
        showStatus(
          'Сессия истекла. Обнови страницу и войди снова.',
          'error'
        );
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
