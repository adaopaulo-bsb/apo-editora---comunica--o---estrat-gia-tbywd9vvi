//
// pocketbase/hooks/promocao_editor.js — Fase 6 / produção.
//
// Mecanismo ÚNICO e IDEMPOTENTE de promoção pontual a editor, dirigido pela
// coleção config (nunca nome de pessoa fixado em lógica nova):
//   - chaves config "promover_para_editor:<email>" com valor JSON:
//       {"verificado": true, "por": "decisão do admin informada no chat"}
//   - o cron apoPromocaoEditor (a cada 5 min) processa a fila inteira:
//       para cada chave pendente, se o usuário existe → role=editor +
//       verified=true + auditoria; se NÃO existe → NADA acontece (a chave
//       permanece para quando ele se cadastrar; é o caso do Adão, que vai se
//       cadastrar pelo app — a promoção roda sozinha no primeiro cron após
//       o cadastro).
//   - a chave SÓ é removida depois do sucesso (e a remoção é uma linha em
//     auditoria) — falha no meio não perde o pedido.
//   - sem chaves pendentes, o cron termina em milissegundos (no-op).
//
// Situação registrada nesta rodada:
//   - figadoecoracao@gmail.com: PROMOVIDA com sucesso pela rodada anterior
//     (comprovado: users.role=editor, verified=true, auditoria em 15:10Z);
//     o cron aqui é a versão generalizada do mesmo mecanismo.
//   - adaopaulo@gmail.com: NÃO promovido agora (decisão do admin); basta
//     semear a chave config "promover_para_editor:adaopaulo@gmail.com"
//     (feito por migração idempotente 0026) e o cron promo-lo quando a
//     conta existir — sem nova automação, sem nome novo em código.
//
// IMPORTANTE (Skip Cloud): callbacks do JSVM executam em outra VM — toda
// função auxiliar é declarada DENTRO do callback do cron.
//
cronAdd('apoPromocaoEditor', '*/5 * * * *', function () {
  var PREFIXO = 'promover_para_editor:'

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
    // Fila: TODAS as chaves de promoção pendentes (cada uma com o e-mail no
    // próprio nome da chave — nada de pessoa fixada em lógica).
    var fila = $app.findRecordsByFilter('config', "chave ~ '" + PREFIXO + "'", '-created', 50, 0)
    if (!fila || fila.length === 0) return

    for (var i = 0; i < fila.length; i++) {
      var chave = fila[i].getString('chave')
      var email = chave.slice(PREFIXO.length)
      var usuario = null
      try {
        usuario = $app.findFirstRecordByFilter('users', "email = '" + email + "'")
      } catch (_) {}

      if (!usuario) {
        // Ainda não existe (ex.: vai se cadastrar pelo app) — NÃO marca como
        // aplicada; o próximo cron tenta de novo. Log discreto, sem dados.
        logAcao(
          $app,
          null,
          'promocao_editor_aguardando',
          'ok',
          'alvo=usuario_inexistente chave_presente (aguardando cadastro)',
        )
        continue
      }

      try {
        usuario.set('role', 'editor')
        usuario.set('verified', true)
        $app.save(usuario)
        logAcao(
          $app,
          usuario.id,
          'promocao_editor',
          'ok',
          'alvo=promocao_configurada role=editor verified=true',
        )
        // Só remove a chave DEPOIS do sucesso (remoção = auditoria).
        try {
          $app.delete(fila[i])
          logAcao($app, usuario.id, 'promocao_editor_fila_removida', 'ok', 'chave=' + chave)
        } catch (errDel) {
          console.log(
            'APO_PROMO chave_remocao_falhou ' +
              String(errDel && errDel.message ? errDel.message : errDel).slice(0, 200),
          )
        }
      } catch (errPromo) {
        logAcao(
          $app,
          usuario.id,
          'promocao_editor',
          'erro',
          'alvo=promocao_configurada motivo=' +
            String(errPromo && errPromo.message ? errPromo.message : errPromo).slice(0, 200),
        )
        // Sem remover a chave: o próximo cron tenta de novo (idempotente).
      }
    }
  } catch (err) {
    console.log('APO_PROMO erro ' + String(err && err.message ? err.message : err).slice(0, 300))
  }
})
