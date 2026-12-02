(() => {
  const button = document.getElementById('confirm-email-button');
  const message = document.getElementById('confirm-email-message');
  if (!button || !message) return;

  const params = new URLSearchParams(window.location.hash.slice(1));
  let token = params.get('token');

  if (window.location.hash) {
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + window.location.search
    );
  }

  if (!token || !token.trim()) {
    message.textContent = 'Открой ссылку подтверждения из письма.';
    return;
  }

  button.disabled = false;

  button.addEventListener('click', async () => {
    if (button.disabled) return;

    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    message.textContent = 'Подтверждаем адрес…';

    try {
      const response = await fetch(button.dataset.confirmUrl, {
        method: 'POST',
        credentials: 'omit',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      });

      if (response.status === 204) {
        token = null;
        message.textContent =
          'Email подтверждён. Теперь можно войти по email и паролю.';
        button.hidden = true;
        return;
      }

      if (response.status === 400) {
        const data = await response.json().catch(() => ({}));
        const expired = data.detail === 'email_confirmation_expired';
        message.textContent = expired
          ? 'Срок действия ссылки истёк. Для подтверждения нужна новая ссылка.'
          : 'Ссылка недействительна или уже использована. Если адрес подтверждён, перейди ко входу.';
        token = null;
        button.hidden = true;
        return;
      }

      message.textContent =
        'Не удалось подтвердить email. Попробуй ещё раз позже.';
      button.disabled = false;
    } catch {
      message.textContent =
        'Не удалось связаться с сервером. Проверь соединение и попробуй ещё раз.';
      button.disabled = false;
    } finally {
      button.removeAttribute('aria-busy');
    }
  });
})();
