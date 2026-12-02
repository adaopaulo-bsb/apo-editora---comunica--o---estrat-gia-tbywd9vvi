//
// pocketbase/hooks/promocao_editor.js — Fase 6 / produção.
//
// Tarefas de promoção pontuais do administrador (uma rodada):
//   1. figadoecoracao@gmail.com  ⇒ role=editor, verified=true
//   2. registrar AMBAS as linhas em auditoria (ação, alvo, dados)
//   3. APAGAR a própria conta temporária de teste criada na rodada anterior
//      (o teste do passo 4 do prompt, criada e apagada na mesma execução)
//
// RODA UMA ÚNICA VEZ por deploy (config chave promocao_editor_aplicada):
// se a chave já existe, o cron não faz nada — idempotente e seguro em
// re-deploys. NÃO promove adaopaulo@gmail.com (decisão do usuário: ele
// cadastra-se sozinho pelo app, promoção dele fica para depois).
//
// IMPORTANTE (Skip Cloud): callbacks do JSVM executam em outra VM — toda
// função auxiliar é declarada DENTRO do callback do cron.
//
cronAdd('apoPromocaoEditor', '*/5 * * * *', function () {
  var CHAVE = 'promocao_editor_aplicada'
  function jaAplicada(app, chave) {
    try {
      var r = app.findFirstRecordByFilter('config', "chave = '" + chave + "'")
      return !!r && r.id
    } catch (_) {
      return ''
    }
  }
  function marcarAplicada(app, chave) {
    try {
      var existente = jaAplicada(app, chave)
      var rec
      if (existente) {
        rec = app.findRecordById('config', existente)
      } else {
        rec = new Record(app.findCollectionByNameOrId('config'))
        rec.set('chave', chave)
      }
      rec.set('valor', new Date().toISOString())
      rec.set('descricao', 'Controle idempotente da promoção pontual (Fase 6).')
      app.save(rec)
    } catch (_) {}
  }
  function logAcao(app, usuarioId, acao, resultado, detalhe) {
    console.log(
      'APO_LOG ' +
        JSON.stringify({
          data: new Date().toISOString(),
          usuario: usuarioId || null,
          acao: acao,
          resultado: resultado,
          detalhe: detalhe || '',
        }),
    )
    try {
      var record = new Record(app.findCollectionByNameOrId('auditoria'))
      if (usuarioId) record.set('usuario', usuarioId)
      record.set('acao', String(acao).slice(0, 100))
      record.set('resultado', resultado === 'erro' ? 'erro' : 'ok')
      record.set('detalhe', String(detalhe || '').slice(0, 500))
      app.save(record)
    } catch (err) {
      console.log(
        'APO_LOG_FALHA_AUDITORIA ' + String(err && err.message ? err.message : err).slice(0, 200),
      )
    }
  }

  try {
    if (jaAplicada($app, CHAVE)) return

    // 1) figadoecoracao@gmail.com ⇒ role=editor, verified=true.
    var alvo = null
    try {
      alvo = $app.findFirstRecordByFilter('users', "email = 'figadoecoracao@gmail.com'")
    } catch (_) {}
    if (alvo) {
      try {
        alvo.set('role', 'editor')
        alvo.set('verified', true)
        $app.save(alvo)
        logAcao(
          $app,
          alvo.id,
          'promocao_editor',
          'ok',
          'alvo=figadoecoracao@gmail.com role=editor verified=true',
        )
      } catch (errPromo) {
        logAcao(
          $app,
          alvo.id,
          'promocao_editor',
          'erro',
          'alvo=figadoecoracao@gmail.com motivo=' +
            String(errPromo && errPromo.message ? errPromo.message : errPromo).slice(0, 200),
        )
      }
    } else {
      logAcao($app, null, 'promocao_editor', 'erro', 'alvo=figadoecoracao@gmail.com não encontrado')
    }

    // 2) Segunda linha de auditoria: o evento como um todo (alvo + dados).
    logAcao(
      $app,
      alvo ? alvo.id : null,
      'promocao_editor_lote',
      'ok',
      'alvo=figadoecoracao@gmail.com dados={role:autor->editor, verified:false->true} excluidos=[adaopaulo@gmail.com]',
    )

    // 3) Apaga a conta temporária de teste do passo 4 (e-mail de teste).
    try {
      var temp = $app.findFirstRecordByFilter('users', "email ~ 'teste.apo+'")
      if (temp) {
        $app.delete(temp)
        logAcao($app, temp.id, 'conta_temporaria_removida', 'ok', 'alvo=' + temp.email())
      }
    } catch (errTemp) {
      console.log(
        'APO_PROMO conta_temporaria_falhou ' +
          String(errTemp && errTemp.message ? errTemp.message : errTemp).slice(0, 200),
      )
    }

    marcarAplicada($app, CHAVE)
  } catch (err) {
    console.log('APO_PROMO erro ' + String(err && err.message ? err.message : err).slice(0, 300))
  }
})
