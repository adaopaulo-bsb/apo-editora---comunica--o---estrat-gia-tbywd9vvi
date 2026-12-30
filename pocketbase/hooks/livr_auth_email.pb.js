// Native PocketBase only, users collection. Never log/generated token or recipient.
// New links use a URL fragment rather than a query/path so the credential
// never appears in web server logs. Exact origin allowlist, no request Host.
onMailerRecordPasswordResetSend(function(e) {
  const site = String($os.getenv('SITE_URL') || '').replace(/\/$/,'')
  const mock = $os.getenv('LIVR_EMAIL_LOOPBACK_TEST') === 'true'
  const preview = String($os.getenv('RAILWAY_PUBLIC_DOMAIN') || '')
  const isRailwayPreview = /^[a-z0-9][a-z0-9-]{0,125}\.up\.railway\.app$/.test(preview) && site === 'https://' + preview
  const valid = mock
    ? (/^http:\/\/127\.0\.0\.1:\d+$/.test(site) || site === 'https://example.invalid')
    : ($os.getenv('LIVR_RUNTIME_MODE') === 'release' && (/^https:\/\/(?:www\.)?editoralivr\.com\.br$/.test(site) || isRailwayPreview))
  const token = String(e.meta.token || '')
  if (!valid || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) || token.length > 2048) throw new Error('auth_email_origin_not_configured')
  const url = site + '/redefinir-senha#token=' + token
  e.message.subject = 'Redefina sua senha | Editora Livr'
  e.message.html = '<p>Recebemos um pedido para redefinir a senha de uma conta na Editora Livr.</p><p><a href="' + url + '">Criar uma nova senha</a></p><p>Se você não solicitou a alteração, ignore esta mensagem. Não compartilhe este link.</p><p>Editora Livr<br>Para ler. Para ouvir. Para todos.</p>'
  e.message.text = 'Recebemos um pedido para redefinir a senha de uma conta na Editora Livr. Para criar uma nova senha, acesse:\n' + url + '\nSe você não solicitou a alteração, ignore esta mensagem. Não compartilhe este link.\nEditora Livr'
  e.next()
}, 'users')

onMailerRecordVerificationSend(function(e) {
  const site = String($os.getenv('SITE_URL') || '').replace(/\/$/,'')
  const mock = $os.getenv('LIVR_EMAIL_LOOPBACK_TEST') === 'true'
  const preview = String($os.getenv('RAILWAY_PUBLIC_DOMAIN') || '')
  const isRailwayPreview = /^[a-z0-9][a-z0-9-]{0,125}\.up\.railway\.app$/.test(preview) && site === 'https://' + preview
  const valid = mock
    ? (/^http:\/\/127\.0\.0\.1:\d+$/.test(site) || site === 'https://example.invalid')
    : ($os.getenv('LIVR_RUNTIME_MODE') === 'release' && (/^https:\/\/(?:www\.)?editoralivr\.com\.br$/.test(site) || isRailwayPreview))
  const token = String(e.meta.token || '')
  if (!valid || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) || token.length > 2048) throw new Error('auth_email_origin_not_configured')
  const url = site + '/verify-email#token=' + token
  e.message.subject = 'Confirme seu e-mail | Editora Livr'
  e.message.html = '<p>Boas-vindas à Editora Livr!</p><p><a href="' + url + '">Confirmar meu e-mail</a></p><p>Se você não solicitou este cadastro, ignore esta mensagem. Não compartilhe este link.</p><p>Editora Livr<br>Para ler. Para ouvir. Para todos.</p>'
  e.message.text = 'Boas-vindas à Editora Livr! Para confirmar seu e-mail, acesse:\n' + url + '\nSe você não solicitou este cadastro, ignore esta mensagem. Não compartilhe este link.\nEditora Livr'
  e.next()
}, 'users')

// Security notification for a new device: localized, preserving the native
// login detail while avoiding embedded user-controlled markup or links.
onMailerRecordAuthAlertSend(function(e) {
  const decoded = {'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'\"','&#34;':'\"','&#39;':"'"}
  const information = String(e.meta.info || '').slice(0, 2000).replace(/&(?:amp|lt|gt|quot|#34|#39);/g,function(x){return decoded[x]})
  const safe = information.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')
  e.message.subject='Novo acesso à sua conta | Editora Livr'
  const instruction='Se foi você, não é necessário fazer nada. Se não reconhece esse acesso, entre na sua conta pelo endereço habitual e altere a senha imediatamente.'
  e.message.html='<p>Detectamos um acesso à sua conta da Editora Livr a partir de um dispositivo ou local ainda não reconhecido.</p>'+(safe?'<p><strong>Detalhes do acesso:</strong></p><p>'+safe.replace(/\r?\n/g,'<br>')+'</p>':'')+'<p>'+instruction+'</p><p>Editora Livr</p>'
  e.message.text='Detectamos um acesso à sua conta da Editora Livr a partir de um dispositivo ou local ainda não reconhecido.\n'+(information?'\nDetalhes do acesso:\n'+information+'\n':'')+'\n'+instruction+'\n\nEditora Livr'
  e.next()
})
