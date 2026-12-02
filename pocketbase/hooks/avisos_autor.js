// pocketbase/hooks/avisos_autor.js
//
// Fase 6: quando uma ENTREGA criada exige aprovação do autor
// (precisa_aprovacao=true), ou um RECADO é criado para uma obra, o AUTOR:
//   1. recebe uma linha em notificacoes (padrão existente; destinatario);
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
// A auditoria usa usuario/acao/resultado/detalhe (coleção auditoria, 0005).
//
// DEFESA (produção): coleções opcionais (entregas, recados) podem não existir
// ainda em alguma cópia da base. O registro do hook e a lógica de aviso NUNCA
// podem derrubar uma operação principal (ex.: criação de usuário) — por isso
// cada registro de hook fica em try/catch e a lógica só é ligada se a coleção
// existir. Nenhum caminho deste arquivo lança para fora do callback.
//
// REGRA DE PROTEÇÃO: este hook roda server-side apenas; nada de src/.
//
cronAdd('apoAvisosHealthcheck', '0 3 * * *', function () {
  // job vazio de healthcheck: garante que o hook carrega sem erros no deploy
  // e que a VM dos hooks mantém os binds. NÃO cria nem apaga dados.
  console.log('APO_AVISOS ok')
})

function colecaoExiste(app, nome) {
  try {
    return !!app.findCollectionByNameOrId(nome)
  } catch (_) {
    return false
  }
}

try {
  if (colecaoExiste($app, 'entregas')) {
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
  } else {
    console.log('APO_AVISOS colecao entregas ausente; aviso de entrega desligado')
  }
} catch (errRegEnt) {
  console.log(
    'APO_AVISOS registro_entrega_falhou motivo=' +
      String(errRegEnt && errRegEnt.message ? errRegEnt.message : errRegEnt).slice(0, 200),
  )
}

try {
  if (colecaoExiste($app, 'recados')) {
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
  } else {
    console.log('APO_AVISOS colecao recados ausente; aviso de recado desligado')
  }
} catch (errRegRec) {
  console.log(
    'APO_AVISOS registro_recado_falhou motivo=' +
      String(errRegRec && errRegRec.message ? errRegRec.message : errRegRec).slice(0, 200),
  )
}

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

  var autorUserId = ''
  try {
    autorUserId = resolverAutorDaObra(app, obraId)
  } catch (errAutor) {
    console.log(
      'APO_AVISOS entrega=' +
        entrega.id +
        ' motivo=autor_nao_resolvido detalhe=' +
        String(errAutor && errAutor.message ? errAutor.message : errAutor).slice(0, 120),
    )
    return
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

  var autorUserId = ''
  try {
    autorUserId = resolverAutorDaObra(app, obraId)
  } catch (errAutor) {
    console.log(
      'APO_AVISOS recado=' +
        recado.id +
        ' motivo=autor_nao_resolvido detalhe=' +
        String(errAutor && errAutor.message ? errAutor.message : errAutor).slice(0, 120),
    )
    return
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

// Resolve o user do autor da obra: obras.autor_id; reserva obras.autor
// (perfil autores.usuario) para obras antigas. TODA falha vira string vazia —
// nunca propaga erro para o gatilho.
function resolverAutorDaObra(app, obraId) {
  var obra = null
  try {
    obra = app.findRecordById('obras', obraId)
  } catch (_) {
    return ''
  }
  if (!obra) return ''

  var autorUserId = ''
  try {
    autorUserId = obra.getString('autor_id') || ''
  } catch (_) {}

  if (!autorUserId) {
    try {
      var autorId = obra.getString('autor') || ''
      if (autorId) {
        var perfil = app.findRecordById('autores', autorId)
        autorUserId = perfil.getString('usuario') || ''
      }
    } catch (_) {}
  }
  return autorUserId
}

// Linha na coleção notificacoes (padrão da migração 0006: destinatario,
// titulo, conteudo, lida — só o que existe é gravado; campo ausente é
// ignorado silenciosamente para não derrubar a notificação).
function criarNotificacao(app, usuarioId, entidadeId, tipo) {
  try {
    var not = new Record(app.findCollectionByNameOrId('notificacoes'))
    var titulo = 'Há novidade sobre a sua obra'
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
// Envia via $app.newMailClient() nativo do PocketBase com SMTP do ambiente. Se
// o SMTP não estiver configurado, registra a pendência
// (acao=avisos_email_sem_smtp) e NÃO quebra o fluxo da entrega/recado.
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

// Auditoria (padrão da migração 0005): usuario, acao, resultado, detalhe —
// só ids/contagens, NUNCA conteúdo.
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
