// Exclusively in the separate SAD audit container, never in the production Dockerfile.
routerUse(new Middleware(function(e) {
  const path=String(e.request.url.path || '')
  const method=String(e.request.method || '')
  if ($os.getenv('LIVR_AUDIT_ISOLATED') !== 'true') return e.json(503,{message:'Ambiente de avaliação indisponível.'})
  e.response.header().set('Cache-Control','private, no-store')
  e.response.header().set('X-Robots-Tag','noindex, nofollow')
  const isAuth=(method==='POST' && (path==='/api/collections/users/auth-with-password' || path==='/api/collections/users/auth-refresh' || path==='/api/files/token'))
  const isRead=(method==='GET'||method==='HEAD')
  if (path==='/_' || path.startsWith('/_/') || path.includes('_superusers') || path==='/api/settings' || path.startsWith('/api/settings/') || path.startsWith('/api/backups') || path.startsWith('/api/logs')) return e.json(403,{message:'Acesso técnico indisponível no ambiente de avaliação.'})
  if (!isRead && !isAuth && method!=='OPTIONS') return e.json(403,{message:'Operação bloqueada no ambiente isolado de avaliação de acessibilidade. Nenhuma transação ou envio é efetuado.'})
  // Keep operator-specific administrative APIs unavailable, even for read operations.
  if (path.startsWith('/api/collections') && !/^\/api\/collections\/[^/]+\/(records(?:\/[^/]+)?|auth-with-password|auth-refresh)$/.test(path)) return e.json(403,{message:'Apenas consultas a dados fictícios são permitidas.'})
  e.next()
}, -9999))
