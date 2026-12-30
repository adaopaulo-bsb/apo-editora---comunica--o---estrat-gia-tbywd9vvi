// Candidate only. Railway Hobby/Trial blocks outbound SMTP; use HTTPS delivery.
// Do not log tokens, recipients, message contents, or provider responses.
onMailerSend(function(e) {
  const transport = String($os.getenv('LIVR_EMAIL_TRANSPORT') || '')
  const mode = String($os.getenv('LIVR_RUNTIME_MODE') || '')
  const mock = mode === 'local-loopback-test' && $os.getenv('LIVR_EMAIL_LOOPBACK_TEST') === 'true'
  const authorized = mode === 'release' && $os.getenv('LIVR_RELEASE_APPROVED') === 'true' && $os.getenv('LIVR_EMAIL_EXTERNAL_ENABLED') === 'true'
  // Block ALL fallback transports; only a loopback test or explicitly authorized release may send.
  if (transport !== 'resend' || (!mock && !authorized)) throw new Error('email_delivery_disabled')
  const key = String($os.getenv('RESEND_API_KEY') || '')
  const sender = String($os.getenv('RESEND_FROM') || '')
  const endpoint = mock ? String($os.getenv('LIVR_EMAIL_TEST_ENDPOINT') || '') : 'https://api.resend.com/emails'
  if (!mock && !/^re_[A-Za-z0-9_-]+$/.test(key)) throw new Error('email_transport_invalid_key')
  if (!mock && sender !== 'Editora Livr <notificacoes@envio.editoralivr.com.br>') throw new Error('email_transport_invalid_sender')
  if (mock && key !== 'synthetic-only') throw new Error('email_test_key_required')
  if (!key || !sender || (mock && !/^http:\/\/127\.0\.0\.1:\d+\/emails$/.test(endpoint))) throw new Error('email_transport_not_configured')
  const m = e.message
  if (!m || !m.to || !m.to.length || (m.attachments && Object.keys(m.attachments).length) || (m.inlineAttachments && Object.keys(m.inlineAttachments).length)) throw new Error('unsupported_email_message')
  const address = function(o) { return String(o.address || '') }
  const to = Array.from(m.to).map(address), cc = Array.from(m.cc || []).map(address), bcc = Array.from(m.bcc || []).map(address)
  if (!mock && to.concat(cc,bcc).length!==1) throw new Error('transactional_single_recipient_required')
  if ($os.getenv('LIVR_PREVIEW_GUARD_ENABLED') === 'true' && to.concat(cc,bcc).some(function(a){return a.toLowerCase() !== String($os.getenv('LIVR_PREVIEW_RECIPIENT') || '').toLowerCase()})) throw new Error('preview_recipient_not_allowed')
  if (mock && to.concat(cc,bcc).some(function(a){return !a.endsWith('@example.invalid')})) throw new Error('test_recipient_not_allowed')
  const body = {from:sender,to:to,subject:String(m.subject || '')}
  if (String(m.html || '')) body.html = String(m.html)
  if (String(m.text || '')) body.text = String(m.text)
  if (cc.length) body.cc=cc
  if (bcc.length) body.bcc=bcc
  const serialized = JSON.stringify(body)
  // Validation uses a durable four-attempt cap. Commit the reservation
  // before contacting the provider; ambiguous outcomes never get a refund.
  if ($os.getenv('LIVR_PREVIEW_GUARD_ENABLED') === 'true') {
    try {
      const reservation = new DynamicModel({used:0})
      $app.db().newQuery("UPDATE livr_preview_mail_budget SET used = used + 1 WHERE id = 1 AND used < 4 RETURNING used").one(reservation)
      if (Number(reservation.used)<1 || Number(reservation.used)>4) throw new Error('preview_email_cap')
    } catch (_) { throw new Error('preview_email_cap') }
  }
  let resp
  try { resp=$http.send({url:endpoint,method:'POST',timeout:20,headers:{'content-type':'application/json','Authorization':'Bearer '+key,'Idempotency-Key':'livr-'+$security.sha256(serialized)},body:serialized}) }
  catch (_) {throw new Error('email_transport_unavailable')}
  let result
  try {result=resp.json && typeof resp.json==='object'?resp.json:JSON.parse(resp.body)} catch (_) {throw new Error('email_transport_invalid_response')}
  if (Number(resp.statusCode)<200 || Number(resp.statusCode)>=300 || !result || !result.id) throw new Error('email_transport_rejected')
  // Success: do NOT call e.next(), which would send a duplicate via SMTP.
})
