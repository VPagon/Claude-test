const express = require('express');
const sql = require('mssql');
const path = require('path');

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function getPrincipal(req) {
  const name = req.header('x-ms-client-principal-name');
  const id = req.header('x-ms-client-principal-id');
  const token = req.header('x-ms-token-aad-access-token');
  return { name, id, token };
}

app.get('/api/whoami', (req, res) => {
  const { name, id, token } = getPrincipal(req);
  if (!name) {
    return res.status(401).json({ error: 'Not signed in.' });
  }
  res.json({ name, id, hasSqlToken: Boolean(token) });
});

app.post('/api/query', async (req, res) => {
  const { server, database, query } = req.body || {};
  const { name, token } = getPrincipal(req);

  if (!name) {
    return res.status(401).json({ error: 'Not signed in.' });
  }
  if (!token) {
    return res.status(401).json({
      error: 'No Azure SQL access token available for this session. ' +
        'The app registration needs the "Azure SQL Database" (user_impersonation) delegated ' +
        'permission granted and admin-consented, then sign out and sign back in.'
    });
  }
  if (!server || !database || !query) {
    return res.status(400).json({ error: 'server, database and query are all required.' });
  }

  let pool;
  try {
    pool = await new sql.ConnectionPool({
      server,
      database,
      authentication: {
        type: 'azure-active-directory-access-token',
        options: { token }
      },
      options: { encrypt: true },
      requestTimeout: 30000
    }).connect();

    const result = await pool.request().query(query);
    const recordsets = Array.isArray(result.recordset)
      ? [result.recordset]
      : (result.recordsets || []);

    res.json({
      recordsets: recordsets.map(rs => ({
        columns: rs.columns ? Object.keys(rs.columns) : (rs[0] ? Object.keys(rs[0]) : []),
        rows: rs
      })),
      rowsAffected: result.rowsAffected
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  } finally {
    if (pool) {
      try { await pool.close(); } catch (_) { /* ignore */ }
    }
  }
});

const port = process.env.PORT || 8080;
app.listen(port, () => console.log(`Listening on port ${port}`));
