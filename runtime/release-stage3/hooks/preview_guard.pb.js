// Final provider validation at a generated HTTPS address only.
// Every matching route except the non-sensitive health check must present
// the high entropy operator cookie. Its SHA-256, never the value, is configured.
routerUse(new Middleware(function(e) {
  if ($os.getenv('LIVR_PREVIEW_GUARD_ENABLED') !== 'true') { e.next(); return }
  const path = String(e.request.url.path || '')
  const method = String(e.request.method || '')
  if (path === '/api/health' && (method === 'GET' || method === 'HEAD')) { e.next(); return }
  const expected = String($os.getenv('LIVR_PREVIEW_GATE_SHA256') || '')
  const raw = String(e.request.header.get('Cookie') || '')
  const matches = raw.split(';').map(function(x){return x.trim()}).filter(function(x){return x.startsWith('livr_preview=')})
  const value = matches.length === 1 ? matches[0].slice('livr_preview='.length) : ''
  if (!/^[a-f0-9]{64}$/.test(expected) || !/^[a-zA-Z0-9_-]{43,128}$/.test(value) || $security.sha256(value)!==expected) {
    return e.json(403, {message: 'Prévia reservada.'})
  }
  e.response.header().set('Cache-Control','private, no-store')
  e.response.header().set('X-Robots-Tag','noindex, nofollow')
  e.next()
}, -9999))

// Additional defense: even an authorized preview operator may only create
// the account that receives the agreed test messages. Production is unaffected.
onRecordCreateRequest(function(e){
  if($os.getenv('LIVR_PREVIEW_GUARD_ENABLED')==='true'){
    const email=String(e.record.get('email')||'').toLowerCase()
    if(email!==String($os.getenv('LIVR_PREVIEW_RECIPIENT')||'').toLowerCase()) throw new ForbiddenError('Cadastro não autorizado nesta prévia.')
  }
  e.next()
}, 'users')
