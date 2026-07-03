(() => {
  const userName = document.getElementById('userName');
  const serverInput = document.getElementById('server');
  const databaseInput = document.getElementById('database');
  const sqlInput = document.getElementById('sql');
  const runBtn = document.getElementById('runBtn');
  const statusEl = document.getElementById('status');
  const errorBox = document.getElementById('errorBox');
  const resultsEl = document.getElementById('results');

  const LS_SERVER = 'sqlconsole.server';
  const LS_DATABASE = 'sqlconsole.database';

  serverInput.value = localStorage.getItem(LS_SERVER) || '';
  databaseInput.value = localStorage.getItem(LS_DATABASE) || '';

  fetch('/api/whoami')
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(data => { userName.textContent = data.name; })
    .catch(() => { userName.textContent = 'Not signed in'; });

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
  }

  function clearError() {
    errorBox.textContent = '';
    errorBox.classList.add('hidden');
  }

  function isMutatingQuery(query) {
    const first = query.trim().split(/\s+/)[0]?.toUpperCase();
    return first && !['SELECT', 'WITH', 'EXEC', 'EXECUTE'].includes(first);
  }

  function renderResults(payload) {
    resultsEl.innerHTML = '';

    if (!payload.recordsets || payload.recordsets.length === 0) {
      const meta = document.createElement('div');
      meta.className = 'result-meta';
      const affected = (payload.rowsAffected || []).reduce((a, b) => a + b, 0);
      meta.textContent = `Query completed. Rows affected: ${affected}`;
      resultsEl.appendChild(meta);
      return;
    }

    payload.recordsets.forEach((rs, idx) => {
      const wrap = document.createElement('div');
      wrap.className = 'result-set';

      const table = document.createElement('table');
      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      rs.columns.forEach(col => {
        const th = document.createElement('th');
        th.textContent = col;
        headRow.appendChild(th);
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      rs.rows.forEach(row => {
        const tr = document.createElement('tr');
        rs.columns.forEach(col => {
          const td = document.createElement('td');
          const val = row[col];
          td.textContent = val === null || val === undefined ? 'NULL' : String(val);
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      resultsEl.appendChild(wrap);

      const meta = document.createElement('div');
      meta.className = 'result-meta';
      meta.textContent = `Result set ${idx + 1}: ${rs.rows.length} row(s)`;
      resultsEl.appendChild(meta);
    });
  }

  async function runQuery() {
    const server = serverInput.value.trim();
    const database = databaseInput.value.trim();
    const query = sqlInput.value.trim();

    clearError();
    resultsEl.innerHTML = '';

    if (!server || !database || !query) {
      showError('Server, database and a query are all required.');
      return;
    }

    if (isMutatingQuery(query) && !confirm('This looks like a non-SELECT query. Run it anyway?')) {
      return;
    }

    localStorage.setItem(LS_SERVER, server);
    localStorage.setItem(LS_DATABASE, database);

    runBtn.disabled = true;
    statusEl.textContent = 'Running…';
    const start = performance.now();

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ server, database, query })
      });
      const payload = await res.json();
      if (!res.ok) {
        showError(payload.error || `Request failed (${res.status})`);
      } else {
        renderResults(payload);
      }
    } catch (err) {
      showError(String(err));
    } finally {
      runBtn.disabled = false;
      statusEl.textContent = `Done in ${Math.round(performance.now() - start)}ms`;
    }
  }

  runBtn.addEventListener('click', runQuery);
})();
