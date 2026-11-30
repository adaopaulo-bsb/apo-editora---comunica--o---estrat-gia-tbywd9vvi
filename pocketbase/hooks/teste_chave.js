//
// pocketbase/hooks/teste_chave.js — ARQUIVO TEMPORÁRIO (não faz parte do produto).
// Teste único da chave ANTHROPIC_API_KEY: roda via cron, loga SOMENTE status HTTP
// e tokens (ou status + tipo de erro), grava o resultado em auditoria/config e
// o ARQUIVO SERÁ APAGADO do projeto logo após o teste. Nunca loga a chave.
//
// RESULTADO DO ÚLTIMO TESTE (2026-11-30 17:15:00 UTC, pós-recadastro da chave
// no painel): HTTP 401 authentication_error — a chave continua inválida.
// O cron 'teste_chave_anthropic' se auto-removeu na 1ª execução; para testar
// de novo após trocar a chave, é só fazer o deploy deste arquivo novamente.
// Linha de auditoria correspondente: acao=teste_chave_anthropic resultado=erro.
//
cronAdd('teste_chave_anthropic', '*/5 * * * *', function () {
  var app = $app
  // Roda uma vez só: remove o próprio cron na 1ª execução.
  try {
    cronRemove('teste_chave_anthropic')
  } catch (_) {}

  var chave = ''
  try {
    chave = $os.getenv('ANTHROPIC_API_KEY') || ''
  } catch (_) {}
  if (!chave) {
    console.log('TESTE_ANTHROPIC chave_ausente status=0')
    return
  }

  var status = 0
  var tipoErro = ''
  var tIn = 0
  var tOut = 0
  try {
    var resp = $http.send({
      url: 'https://api.anthropic.com/v1/messages',
      method: 'POST',
      timeout: 30,
      headers: {
        'content-type': 'application/json',
        'x-api-key': chave,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5',
        max_tokens: 16,
        messages: [{ role: 'user', content: 'Responda apenas: ok' }],
      }),
    })
    status = resp && resp.statusCode ? Number(resp.statusCode) : 0
    if (status >= 200 && status < 300) {
      try {
        tIn = Number(resp.json.usage.input_tokens || 0)
        tOut = Number(resp.json.usage.output_tokens || 0)
      } catch (_) {}
      console.log('TESTE_ANTHROPIC status=' + status + ' tokens_in=' + tIn + ' tokens_out=' + tOut)
    } else {
      try {
        var dados = resp.json || {}
        tipoErro = String(dados.error && dados.error.type ? dados.error.type : '')
      } catch (_) {}
      console.log('TESTE_ANTHROPIC status=' + status + ' erro=' + tipoErro)
    }
  } catch (err) {
    tipoErro = 'excecao: ' + String(err && err.message ? err.message : err).slice(0, 60)
    console.log('TESTE_ANTHROPIC ' + tipoErro)
  }

  // Regra do projeto: resultado de log também vira linha de auditoria (sem chave).
  try {
    var record = new Record(app.findCollectionByNameOrId('auditoria'))
    record.set('acao', 'teste_chave_anthropic')
    record.set('resultado', status >= 200 && status < 300 ? 'ok' : 'erro')
    record.set(
      'detalhe',
      'status=' + status + ' erro=' + tipoErro + ' tokens_in=' + tIn + ' tokens_out=' + tOut,
    )
    app.save(record)
  } catch (_) {}
})
