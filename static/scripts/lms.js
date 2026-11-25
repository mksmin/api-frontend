import { Menu } from 'https://cdn.jsdelivr.net/npm/bootstrap@6.0.0-alpha.1/dist/js/bootstrap.bundle.min.js';

const workspace = document.querySelector('.lms-workspace');

if (workspace) {
  const activeTab = document.querySelector(
    'nav[aria-label="Разделы проекта"] [aria-current="page"]'
  );
  const tabScroller = activeTab?.closest('.overflow-x-auto');
  if (tabScroller && tabScroller.scrollWidth > tabScroller.clientWidth) {
    const tabBounds = activeTab.getBoundingClientRect();
    const scrollBounds = tabScroller.getBoundingClientRect();
    tabScroller.scrollLeft +=
      tabBounds.left -
      scrollBounds.left -
      (tabScroller.clientWidth - tabBounds.width) / 2;
  }

  const normalize = (value) =>
    value.normalize('NFKC').toLocaleLowerCase('ru').trim();

  const flowPickers = new Map();
  workspace.querySelectorAll('[data-lms-flow-picker]').forEach((picker) => {
    const dialog = picker.closest('dialog');
    const form = picker.closest('form');
    const value = picker.querySelector('[data-lms-transfer-flow]');
    const toggle = picker.querySelector('[data-bs-toggle="menu"]');
    const label = picker.querySelector('[data-lms-flow-value]');
    const search = picker.querySelector('[data-lms-flow-search]');
    const noResults = picker.querySelector('[data-lms-flow-no-results]');
    const options = Array.from(picker.querySelectorAll('[data-lms-flow-option]'));
    const submit = form.querySelector('[type="submit"]');
    const menu = Menu.getOrCreateInstance(toggle);
    const ready =
      !form.hasAttribute('data-lms-unavailable') &&
      Boolean(form.querySelector('[name="token_key"]')?.value);

    const select = (uuid) => {
      const selected = options.find(
        (option) => option.dataset.bsValue === uuid && !option.disabled
      );
      value.value = selected?.dataset.bsValue || '';
      label.textContent = selected ? selected.textContent.trim() : 'Выбери поток';
      label.classList.toggle('combobox-placeholder', !selected);
      options.forEach((option) => {
        const active = option === selected;
        option.classList.toggle('selected', active);
        option.setAttribute('aria-selected', String(active));
      });
      submit.disabled = !ready || !selected;
    };

    const filter = () => {
      const query = normalize(search.value);
      options.forEach((option) => {
        option.hidden = !normalize(option.textContent).includes(query);
      });
      noResults.hidden = options.some(
        (option) => !option.hidden && !option.disabled
      );
    };

    const reset = (currentFlow) => {
      menu.hide();
      search.value = '';
      options.forEach((option) => {
        option.disabled = option.dataset.bsValue === currentFlow;
      });
      select('');
      filter();
    };

    options.forEach((option) => {
      option.addEventListener('click', () => {
        if (option.disabled) return;
        select(option.dataset.bsValue);
        menu.hide();
        toggle.focus();
      });
    });
    search.addEventListener('input', filter);
    search.addEventListener('keydown', (event) => {
      const available = options.filter(
        (option) => !option.hidden && !option.disabled
      );
      if (event.key === 'Enter') {
        event.preventDefault();
        available[0]?.click();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        event.stopPropagation();
        (event.key === 'ArrowDown' ? available[0] : available.at(-1))?.focus();
      }
    });
    toggle.addEventListener('shown.bs.menu', () => {
      search.value = '';
      filter();
      search.focus();
    });
    dialog.addEventListener('close', () => menu.hide());
    form.addEventListener('submit', (event) => {
      const valid = options.some(
        (option) => !option.disabled && option.dataset.bsValue === value.value
      );
      if (!ready || !valid) {
        event.preventDefault();
        toggle.focus();
      }
    });

    const enrollment = dialog.querySelector('[data-lms-enrollment-uuid]');
    const trigger = Array.from(
      workspace.querySelectorAll('[data-enrollment-uuid]')
    ).find((button) => button.dataset.enrollmentUuid === enrollment.value);
    if (trigger) {
      dialog.querySelector('[data-lms-participant-name]').textContent =
        trigger.dataset.participantName;
    }
    const saved = value.value;
    reset(trigger?.dataset.flowUuid || '');
    select(saved);
    flowPickers.set(dialog, reset);
  });

  workspace.querySelectorAll('[data-lms-open-dialog]').forEach((button) => {
    button.addEventListener('click', () => {
      const dialog = document.getElementById(button.dataset.lmsOpenDialog);
      if (!(dialog instanceof HTMLDialogElement)) return;

      const enrollmentInput = dialog.querySelector(
        '[data-lms-enrollment-uuid]'
      );
      const participantName = dialog.querySelector(
        '[data-lms-participant-name]'
      );

      if (enrollmentInput) {
        enrollmentInput.value = button.dataset.enrollmentUuid || '';
      }
      if (participantName) {
        participantName.textContent = button.dataset.participantName || '';
      }
      flowPickers.get(dialog)?.(button.dataset.flowUuid || '');

      dialog.showModal();
    });
  });

  const historyDialog = workspace.querySelector('#participant-history');
  if (historyDialog) {
    const name = historyDialog.querySelector('[data-lms-history-name]');
    const status = historyDialog.querySelector('[data-lms-history-status]');
    const error = historyDialog.querySelector('[data-lms-history-error]');
    const empty = historyDialog.querySelector('[data-lms-history-empty]');
    const list = historyDialog.querySelector('[data-lms-history-list]');
    const retry = historyDialog.querySelector('[data-lms-history-retry]');
    const actions = {
      enrolled: 'Зачислен',
      transferred: 'Переведён в другой поток',
      excluded: 'Исключён',
      restored: 'Зачисление восстановлено',
    };
    const dateFormat = new Intl.DateTimeFormat('ru-RU', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
    });
    let historyUrl = '';
    let historyRequest = null;

    const renderEvent = (event) => {
      const item = document.createElement('li');
      const header = document.createElement('div');
      header.className = 'lms-history-event-header';
      const title = document.createElement('strong');
      title.textContent = actions[event.action] || 'Изменение зачисления';
      const time = document.createElement('time');
      time.dateTime = event.created_at;
      time.textContent = dateFormat.format(new Date(event.created_at));
      header.append(title, time);

      const detail = document.createElement('p');
      const before = event.before_state?.flow_title || 'Без потока';
      const after = event.after_state?.flow_title || 'Без потока';
      detail.textContent = event.action === 'transferred'
        ? `«${before}» → «${after}»`
        : `Поток: «${after}»`;
      const actor = document.createElement('p');
      actor.textContent = `Автор: ${event.actor_name || 'Пользователь'}`;
      item.append(header, detail, actor);
      return item;
    };

    const loadHistory = async () => {
      if (!historyDialog.open) return;
      historyRequest?.abort();
      const request = new AbortController();
      historyRequest = request;
      list.replaceChildren();
      error.hidden = true;
      empty.hidden = true;
      retry.hidden = true;
      status.textContent = 'Загружаем историю…';
      historyDialog.setAttribute('aria-busy', 'true');
      let failureMessage = 'Не удалось загрузить историю. Попробуй ещё раз.';

      try {
        const response = await fetch(historyUrl, {
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: request.signal,
        });
        if (response.redirected || [401, 403].includes(response.status)) {
          failureMessage = 'Сессия истекла. Обнови страницу и войди снова.';
          throw new Error('Authentication required');
        }
        if (response.status === 404) {
          failureMessage = 'Зачисление не найдено или больше недоступно.';
        }
        if (!response.ok) throw new Error('History request failed');
        const events = await response.json();
        if (!Array.isArray(events)) throw new Error('Invalid history response');
        if (request.signal.aborted || historyRequest !== request) return;
        list.replaceChildren(...events.map(renderEvent));
        empty.hidden = events.length !== 0;
        status.textContent = events.length ? `Записей в истории: ${events.length}` : '';
      } catch {
        if (request.signal.aborted || historyRequest !== request) return;
        status.textContent = '';
        error.textContent = failureMessage;
        error.hidden = false;
        retry.hidden = false;
      } finally {
        if (historyRequest === request) {
          historyDialog.removeAttribute('aria-busy');
        }
      }
    };

    workspace.querySelectorAll('[data-lms-history-url]').forEach((button) => {
      button.addEventListener('click', () => {
        historyUrl = button.dataset.lmsHistoryUrl;
        name.textContent = button.dataset.participantName || '';
        historyDialog.showModal();
        loadHistory();
      });
    });
    retry.addEventListener('click', loadHistory);
    historyDialog.addEventListener('close', () => {
      historyRequest?.abort();
      historyRequest = null;
      historyDialog.removeAttribute('aria-busy');
    });
  }

  workspace.querySelectorAll('[data-lms-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => button.closest('dialog')?.close());
  });

  workspace.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      ) {
        dialog.close();
      }
    });
  });

  workspace.querySelectorAll('form[data-lms-unavailable]').forEach((form) => {
    form.addEventListener('submit', (event) => event.preventDefault());
    form.querySelectorAll('[type="submit"]').forEach((button) => {
      button.disabled = true;
    });
  });

  workspace.querySelectorAll('dialog[data-lms-auto-open]').forEach((dialog) => {
    if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;

    dialog.showModal();
    dialog.querySelector('[role="alert"]')?.focus();
  });

  workspace.querySelectorAll('[data-lms-filter-scope]').forEach((scope) => {
    const form = scope.querySelector('[data-lms-filter-form]');
    if (!form) return;
    const rows = Array.from(scope.querySelectorAll('[data-lms-filter-row]'));
    const noResults = scope.querySelector('[data-lms-no-results]');
    const visibleCount = scope.querySelector('[data-lms-visible-count]');
    const table = scope.querySelector('.lms-table-scroll');

    const filter = () => {
      const values = {};
      form.querySelectorAll('[data-lms-filter]').forEach((input) => {
        values[input.dataset.lmsFilter] = input.value;
      });

      const query = normalize(values.search || '');
      let visible = 0;
      rows.forEach((row) => {
        const matches =
          (!query || normalize(row.dataset.search || '').includes(query)) &&
          (!values.flow || row.dataset.flow === values.flow) &&
          (!values.status || row.dataset.status === values.status) &&
          (!values['date-from'] || row.dataset.date >= values['date-from']) &&
          (!values['date-to'] || row.dataset.date <= values['date-to']);
        row.hidden = !matches;
        if (matches) visible += 1;
      });

      if (visibleCount) visibleCount.textContent = String(visible);
      if (noResults) noResults.hidden = visible !== 0;
      if (table) table.hidden = visible === 0;
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      filter();
    });
    form.addEventListener('input', filter);
    form.addEventListener('change', filter);
    form.addEventListener('reset', () => window.setTimeout(filter, 0));
    filter();
  });

  workspace.querySelectorAll('[data-lms-session-form]').forEach((form) => {
    const start = form.querySelector('[data-lms-start-time]');
    const end = form.querySelector('[data-lms-end-time]');
    const validate = () => {
      end.setCustomValidity(
        start.value && end.value && end.value <= start.value
          ? 'Время окончания должно быть позже времени начала.'
          : ''
      );
    };
    start.addEventListener('input', validate);
    end.addEventListener('input', validate);
    form.addEventListener('reset', () => window.setTimeout(validate, 0));
  });

  workspace.querySelectorAll('[data-lms-period-form]').forEach((form) => {
    const start = form.querySelector('[data-lms-period-start]');
    const end = form.querySelector('[data-lms-period-end]');
    const validate = () => {
      end.setCustomValidity(
        start.value && end.value && end.value < start.value
          ? 'Дата окончания не может быть раньше даты начала.'
          : ''
      );
    };
    start.addEventListener('input', validate);
    end.addEventListener('input', validate);
    validate();
  });

  workspace.querySelectorAll('input[required]:not([type])').forEach((input) => {
    input.addEventListener('input', () => {
      input.setCustomValidity(
        input.value && !input.value.trim() ? 'Заполни это поле.' : ''
      );
    });
  });

  workspace.querySelectorAll('input[type="file"]').forEach((input) => {
    input.addEventListener('change', () => {
      const file = input.files[0];
      input.setCustomValidity(
        file && !file.name.toLocaleLowerCase().endsWith('.xlsx')
          ? 'Выбери файл в формате XLSX.'
          : ''
      );
    });
  });

  const attendanceForms = Array.from(
    workspace.querySelectorAll('[data-lms-attendance-form]')
  );
  attendanceForms.forEach((form) => {
    const selects = Array.from(form.querySelectorAll('[data-lms-attendance]'));
    const save = form.querySelector('[data-lms-save]');
    const reset = form.querySelector('[data-lms-reset-attendance]');
    const dirtyMessage = form.querySelector('[data-lms-dirty-message]');
    const cleanMessage = form.querySelector('[data-lms-clean-message]');

    const update = () => {
      const counts = { present: 0, absent: 0, unmarked: 0 };
      let changed = 0;
      selects.forEach((select) => {
        select.dataset.status = select.value;
        const key = select.value || 'unmarked';
        counts[key] += 1;
        if (select.value !== select.dataset.originalStatus) changed += 1;
      });
      Object.entries(counts).forEach(([key, value]) => {
        const counter = workspace.querySelector(`[data-lms-count="${key}"]`);
        if (counter) counter.textContent = String(value);
      });
      form.dataset.dirty = changed > 0 ? 'true' : 'false';
      if (save) {
        save.disabled = changed === 0 || form.dataset.lmsSaveEnabled !== 'true';
      }
      if (reset) reset.disabled = changed === 0;
      if (dirtyMessage) {
        dirtyMessage.hidden = changed === 0;
        dirtyMessage.textContent = `Несохранённых изменений: ${changed}`;
      }
      if (cleanMessage) cleanMessage.hidden = changed !== 0;
    };

    form.addEventListener('change', update);
    form.addEventListener('reset', () => window.setTimeout(update, 0));
    form.addEventListener('submit', (event) => {
      if (event.defaultPrevented) return;
      if (
        form.dataset.lmsSaveEnabled !== 'true' ||
        form.dataset.dirty !== 'true'
      ) {
        event.preventDefault();
        return;
      }
      form.dataset.submitting = 'true';
    });
    update();
  });

  window.addEventListener('beforeunload', (event) => {
    if (
      attendanceForms.some(
        (form) =>
          form.dataset.dirty === 'true' && form.dataset.submitting !== 'true'
      )
    ) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
}
