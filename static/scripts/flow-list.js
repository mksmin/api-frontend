const flowCounts = document.querySelector('[data-lms-flow-counts]');

if (flowCounts) {
  const counters = Array.from(flowCounts.querySelectorAll('[data-lms-flow-count]'));
  const status = flowCounts.querySelector('[data-lms-flow-count-status]');
  const retry = flowCounts.querySelector('[data-lms-flow-count-retry]');
  let activeRequest = null;

  const loadCounts = async () => {
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    flowCounts.setAttribute('aria-busy', 'true');
    counters.forEach((counter) => { counter.textContent = '—'; });
    status.textContent = 'Загружаем количество слушателей…';
    status.hidden = false;
    retry.hidden = true;
    let failureMessage = 'Не удалось загрузить количество слушателей.';

    try {
      const response = await fetch(flowCounts.dataset.lmsParticipantsUrl, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'text/html' },
        signal: request.signal,
      });
      if (response.redirected || [401, 403].includes(response.status)) {
        failureMessage = 'Сессия истекла. Обнови страницу и войди снова.';
        throw new Error('Authentication required');
      }
      if (!response.ok) throw new Error('Participant request failed');
      const html = await response.text();
      const page = new DOMParser().parseFromString(html, 'text/html');
      const participants = page.querySelector('[data-lms-filter-scope]');
      if (!participants) throw new Error('Participant list is missing');
      const counts = new Map();
      participants.querySelectorAll('[data-lms-filter-row]').forEach((row) => {
        if (row.dataset.status !== 'active') return;
        const flow = row.dataset.flow;
        counts.set(flow, (counts.get(flow) || 0) + 1);
      });
      if (request.signal.aborted || activeRequest !== request) return;
      counters.forEach((counter) => {
        counter.textContent = String(counts.get(counter.dataset.lmsFlowCount) || 0);
      });
      status.textContent = '';
      status.hidden = true;
    } catch {
      if (request.signal.aborted || activeRequest !== request) return;
      status.textContent = failureMessage;
      retry.hidden = false;
    } finally {
      if (activeRequest === request) flowCounts.removeAttribute('aria-busy');
    }
  };

  retry.addEventListener('click', loadCounts);
  window.addEventListener('pagehide', () => activeRequest?.abort());
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) loadCounts();
  });
  loadCounts();
}
