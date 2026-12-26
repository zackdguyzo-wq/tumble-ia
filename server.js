// Tumble AI — backend OpenAI sicuro (la chiave resta sul server)
const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini';
const ROOT = __dirname;
const TYPES = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.txt':'text/plain; charset=utf-8'};
function send(res, status, data, type='application/json; charset=utf-8') { res.writeHead(status, {'Content-Type':type,'X-Content-Type-Options':'nosniff'}); res.end(typeof data === 'string' ? data : JSON.stringify(data)); }
const server = http.createServer(async (req,res) => {
  if (req.method === 'POST' && req.url === '/api/chat') {
    if (!API_KEY) return send(res, 503, {error:'OPENAI_API_KEY non configurata sul server.'});
    let body=''; req.on('data', chunk => { body += chunk; if (body.length > 100000) req.destroy(); });
    req.on('end', async () => {
      try {
        const parsed = JSON.parse(body || '{}');
        const messages = Array.isArray(parsed.messages) ? parsed.messages.slice(-20) : [];
        if (!messages.length) return send(res, 400, {error:'Messaggi mancanti.'});
        const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
          method:'POST', headers:{'Authorization':`Bearer ${API_KEY}`,'Content-Type':'application/json'},
          body:JSON.stringify({model:MODEL,messages, max_tokens:1500})
        });
        const result = await upstream.json();
        if (!upstream.ok) return send(res, upstream.status, {error: result.error?.message || 'Errore dal servizio AI.'});
        return send(res, 200, result);
      } catch (e) { return send(res, 500, {error:'Errore durante la richiesta: '+e.message}); }
    });
    return;
  }
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const requested = pathname === '/' ? '/index.html' : pathname;
  const file = path.resolve(ROOT, '.' + requested);
  if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT,'index.html')) return send(res,403,{error:'Accesso negato'});
  fs.readFile(file, (err, data) => err ? send(res,404,'File non trovato','text/plain; charset=utf-8') : send(res,200,data,TYPES[path.extname(file)] || 'application/octet-stream'));
});
server.listen(PORT, () => console.log(`Tumble AI attivo su http://localhost:${PORT}`));
