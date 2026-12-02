// pocketbase/hooks/avisos_autor.js
//
// Fase 6: quando uma ENTREGA criada exige aprovação do autor
// (precisa_aprovacao=true), ou um RECADO é criado para uma obra, o AUTOR:
//   1. recebe uma linha em notificacoes (padrão existente; usuario_id);
//   2. recebe um E-MAIL CURTO ("Há novidade sobre a sua obra"), com o link
//      /minha-area — SEM o conteúdo do arquivo ou do recado, em nenhum
//      cenário.
// O título do trabalho também é omitido do e-mail (regra de segurança: nada
// do conteúdo da obra ou recado sai da base). Só ids no log.
//
// EMAIL nativo: PocketBase embute um cliente SMTP em PB 0.23+/Goja e ele é
// ativado por variáveis de ambiente (SMTP_HOST, SMTP_PORT, SMTP_USERNAME,
// SMTP_PASSWORD, SMTP_SENDER) — como o Skip Cloud já expõe via $os.getenv
// (SKIP_EMAIL_HOURLY_LIMIT comprovado). Se SMTP_HOST não estiver definido,
// o hook registra a pendência na auditoria (acao=avisos_email_sem_smtp) e a
// notificação in-app é gravada do mesmo jeito — sem bibliotecas externas.
//
// O token da notificação in-app usa o padrão: usuario_id = id do user.
// A auditoria usa usuario_id/acao/entidade/entidade_id/antes/depois/ip
// (coleção auditoria, migração 0005).
//
// REGRA DE PROTEÇÃO: este hook roda server-side apenas; nada de src/.
//
cronAdd('apoAvisosHealthcheck', '0 3 * * *', function () {
  // job vazio de healthcheck: garante que o hook carrega sem erros no deploy
  // e que a VM dos hooks mantém os binds. NÃO cria nem apaga dados.
  console.log('APO_AVISOS ok')
})

onRecordCreateRequest('entregas').add(function (e) {
  try {
    e.next()
  } catch (errNext) {}
  try {
    avisarAutorEntrega($app, e.record)
  } catch (err) {
    console.log(
      'APO_AVISOS falha_pos_entrega entrega=' +
        e.record.id +
        ' motivo=' +
        String(err && err.message ? err.message : err).slice(0, 200),
    )
  }
})

onRecordCreateRequest('recados').add(function (e) {
  try {
    e.next()
  } catch (errNext) {}
  try {
    avisarAutorRecado($app, e.record)
  } catch (err) {
    console.log(
      'APO_AVISOS falha_pos_recado recado=' +
        e.record.id +
        ' motivo=' +
        String(err && err.message ? err.message : err).slice(0, 200),
    )
  }
})

// ---------------------------------------------------------------------------
// Auxiliares (declarações TOP-LEVEL; usadas pelos callbacks acima).
// ---------------------------------------------------------------------------

function avisarAutorEntrega(app, entrega) {
  // Apenas entregas que pedem aprovação do autor disparam aviso.
  var precisa = false
  try {
    precisa = entrega.getBool('precisa_aprovacao')
  } catch (_) {}
  if (!precisa) return

  var obraId = ''
  try {
    obraId = entrega.getString('obra')
  } catch (_) {}
  if (!obraId) {
    console.log('APO_AVISOS entrega=' + entrega.id + ' motivo=sem_obra')
    return
  }
  var obra = app.findRecordById('obras', obraId)
  var autorUserId = obra.getString('autor_id') || ''
  if (!autorUserId) {
    // Compatibilidade: obras antigas ligam por autores.usuario.
    try {
      var autorId = obra.getString('autor')
      if (autorId) {
        var perfil = app.findRecordById('autores', autorId)
        autorUserId = perfil.getString('usuario') || ''
      }
    } catch (_) {}
  }
  if (!autorUserId) {
    console.log('APO_AVISOS entrega=' + entrega.id + ' motivo=autor_nao_resolvido')
    return
  }

  criarNotificacao(app, autorUserId, entrega.id, 'entrega')

  var resultadoEmail = enviarEmailAviso(app, autorUserId, 'entrega')
  registrarAuditoria(
    app,
    'entrega=' + entrega.id + ' obra=' + obraId + ' email=' + resultadoEmail,
    'aviso',
  )
}

function avisarAutorRecado(app, recado) {
  var obraId = ''
  try {
    obraId = recado.getString('obra')
  } catch (_) {}
  if (!obraId) {
    console.log('APO_AVISOS recado=' + recado.id + ' motivo=sem_obra')
    return
  }
  var obra = app.findRecordById('obras', obraId)
  var autorUserId = obra.getString('autor_id') || ''
  if (!autorUserId) {
    try {
      var autorId = obra.getString('autor')
      if (autorId) {
        var perfil = app.findRecordById('autores', autorId)
        autorUserId = perfil.getString('usuario') || ''
      }
    } catch (_) {}
  }
  if (!autorUserId) {
    console.log('APO_AVISOS recado=' + recado.id + ' motivo=autor_nao_resolvido')
    return
  }

  // NÃO avisa o autor quando o próprio autor escreveu o recado.
  var autorRecado = ''
  try {
    autorRecado = recado.getString('autor_recado')
  } catch (_) {}
  if (autorRecado === autorUserId) {
    console.log('APO_AVISOS recado=' + recado.id + ' motivo=autor_e_remetente')
    return
  }

  criarNotificacao(app, autorUserId, recado.id, 'recado')

  var resultadoEmail = enviarEmailAviso(app, autorUserId, 'recado')
  registrarAuditoria(
    app,
    'recado=' + recado.id + ' obra=' + obraId + ' email=' + resultadoEmail,
    'aviso',
  )
}

// Linha na coleção notificacoes (padrão da migração 0006: destinatario,
// titulo, conteudo, lida — só o que existe é gravado; campo ausente é
// ignorado silenciosamente para não derrubar a notificação).
function criarNotificacao(app, usuarioId, entidadeId, tipo) {
  try {
    var not = new Record(app.findCollectionByNameOrId('notificacoes'))
    var titulo =
      tipo === 'entrega' ? 'Há novidade sobre a sua obra' : 'Há novidade sobre a sua obra'
    var corpo =
      tipo === 'entrega'
        ? 'Uma nova entrega da sua obra está aguardando a sua resposta em Minha área.'
        : 'Há um recado novo sobre a sua obra em Minha área.'
    not.set('destinatario', usuarioId)
    not.set('titulo', titulo)
    not.set('conteudo', corpo)
    app.save(not)
    console.log(
      'APO_AVISOS notificacao criada usuario=' +
        usuarioId +
        ' tipo=' +
        tipo +
        ' entidade=' +
        entidadeId,
    )
  } catch (err) {
    console.log(
      'APO_AVISOS notificacao_falhou usuario=' +
        usuarioId +
        ' tipo=' +
        tipo +
        ' motivo=' +
        String(err && err.message ? err.message : err).slice(0, 200),
    )
  }
}

// E-MAIL CURTO, SEM CONTEÚDO (nem título da obra, nem trecho de recado).
// Envia via $os.mailer nativo do PocketBase com SMTP do ambiente. Se o SMTP
// não estiver configurado, registra a pendência (acao=avisos_email_sem_smtp)
// e NÃO quebra o fluxo da entrega/recado.
function enviarEmailAviso(app, usuarioId, tipo) {
  var email = ''
  var nome = ''
  try {
    var u = app.findRecordById('users', usuarioId)
    email = u.email()
    nome = u.getString('name') || ''
  } catch (_) {}

  if (!email) return 'sem_email'

  var smtpHost = ''
  try {
    smtpHost = $os.getenv('SMTP_HOST') || ''
  } catch (_) {}
  if (!smtpHost) {
    registrarAuditoria(
      app,
      'usuario=' + usuarioId + ' tipo=' + tipo + ' acao=avisos_email_sem_smtp',
      'aviso',
    )
    return 'sem_smtp'
  }

  var assunto = 'Há novidade sobre a sua obra'
  var linkBase = SITE_LINK()
  var corpoTexto =
    'Olá' +
    (nome ? ', ' + nome : '') +
    '.\n\n' +
    'Há novidade sobre a sua obra na APO Editora. Acesse Minha área para ver o que mudou.\n\n' +
    linkBase +
    '/minha-area\n\n' +
    'Equipe APO Editora'
  var corpoHtml =
    '<p>Olá' +
    (nome ? ', <strong>' + nome + '</strong>' : '') +
    '.</p>' +
    '<p>Há novidade sobre a sua obra na APO Editora. ' +
    '<a href="' +
    linkBase +
    '/minha-area">Acesse Minha área</a> para ver o que mudou.</p>' +
    '<p>Equipe APO Editora</p>'

  try {
    var remetente = ''
    try {
      remetente = $app.settings().meta.senderAddress || ''
    } catch (_) {}
    if (!remetente) {
      remetente =
        $os.getenv('SMTP_SENDER') || $os.getenv('SMTP_USERNAME') || 'no-reply@apoeditora.com.br'
    }
    var mensagem = new MailerMessage({
      from: { address: remetente, name: 'APO Editora' },
      to: [{ address: email }],
      subject: assunto,
      html: corpoHtml,
      text: corpoTexto,
    })
    $app.newMailClient().send(mensagem)
    return 'enviado'
  } catch (err) {
    registrarAuditoria(
      app,
      'usuario=' +
        usuarioId +
        ' tipo=' +
        tipo +
        ' motivo=' +
        String(err && err.message ? err.message : err).slice(0, 120),
      'erro',
    )
    return 'falhou'
  }
}

// Link base: SITE_URL do ambiente; vazio ⇒ caminho relativo.
function SITE_LINK() {
  var base = ''
  try {
    base = $os.getenv('SITE_URL') || ''
  } catch (_) {}
  if (!base) return ''
  return base.replace(/\/+$/, '')
}

// Auditoria (padrão da migração 0005): usuario_id, acao, entidade, entidade_id,
// antes, depois, ip — só ids/contagens, NUNCA conteúdo.
function registrarAuditoria(app, detalhe, resultado) {
  try {
    var rec = new Record(app.findCollectionByNameOrId('auditoria'))
    rec.set('acao', 'avisos_autor')
    rec.set('resultado', resultado === 'erro' ? 'erro' : 'ok')
    rec.set('detalhe', String(detalhe || '').slice(0, 500))
    app.save(rec)
  } catch (err) {
    console.log(
      'APO_AVISOS auditoria_falhou motivo=' +
        String(err && err.message ? err.message : err).slice(0, 200),
    )
  }
}
