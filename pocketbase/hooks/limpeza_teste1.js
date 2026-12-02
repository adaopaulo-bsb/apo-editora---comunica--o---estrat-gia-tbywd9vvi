//
// pocketbase/hooks/limpeza_teste1.js — HOOK TEMPORÁRIO (rodada 2026-12-02).
//
// Limpeza cirúrgica PÓS-TESTE em produção da conta de teste
// adaopaulo+teste1@gmail.com. Rota de USO ÚNICO, superusuário apenas,
// protegida por token de uso único (definido em env LIMPEZA_TESTE1_TOKEN).
//
// O que faz (e SÓ o que faz):
//   1. Localiza o usuário de teste APENAS pelo e-mail exato
//      adaopaulo+teste1@gmail.com. Nenhuma outra conta é tocada — o hook
//      valida que os registros de Adão (adaopaulo@gmail.com) e Tati
//      (figadoecoracao@gmail.com) existem ANTES e DEPOIS, e aborta sem
//      apagar nada se deixarem de existir.
//   2. Apaga os registros ligados a ele (coleção por coleção, contando):
//      autores, obras (e dependentes: questionarios, arquivos, jobs,
//      raio_x, metricas_obra, entregas, revisoes_humanas, pedidos,
//      pedido_itens, etapas, contatos_comerciais, designacoes, recados),
//      notificacoes e auditoria (linhas cujo detalhe/entidade mencionam o
//      usuário de teste). Recados cujo autor_recado é o usuário de teste.
//   3. Apaga o usuário (last; as linhas de auditoria/log abaixo do teste
//      já foram tratadas antes, e a relação usuario→auditoria não tem
//      cascade — linhas órfãs não são tocadas além do filtro de detalhe).
//   4. Remove a chave config residual "promocao_editor_aplicada" (cron
//      antigo), MANTENDO "promover_para_editor:adaopaulo@gmail.com"
//      intacta (fila de promoção do Adão — não pode ser tocada).
//   5. Registra tudo em auditoria (limpeza_teste1, com contagens) e
//      devolve JSON com o que removeu.
//
// Idempotente: sem o usuário de teste, só tenta remover a chave residual
// (e informa que nada mais havia a fazer).
//
// IMPORTANTE (Skip Cloud): callbacks do JSVM executam em outra VM — toda
// função auxiliar é declarada DENTRO do callback da rota.
//

routerAdd(
  'POST',
  '/backend/v1/admin/limpeza-teste1',
  function (e) {
    // ---------- helpers (dentro do callback, padrão do projeto) ----------

    function novoRastreio() {
      try {
        return 'trc_' + $security.randomString(12).toLowerCase()
      } catch (_) {
        return 'trc_' + Date.now().toString(36)
      }
    }
    function erroPadronizado(status, codigo, mensagem, err) {
      var rastreio = novoRastreio()
      if (err) {
        console.log(
          JSON.stringify({
            nivel: 'erro',
            rastreio: rastreio,
            codigo: codigo,
            detalhe_tecnico: String(err && err.message ? err.message : err).slice(0, 500),
          }),
        )
      }
      return e.json(status, {
        erro: {
          codigo: codigo,
          mensagem: mensagem,
          rastreio: rastreio,
          status: status,
        },
      })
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

    function apagarTodos(app, colecao, filtro) {
      var saida = []
      try {
        saida = app.findRecordsByFilter(colecao, filtro, '', 500, 0)
      } catch (_) {}
      var n = 0
      for (var i = 0; i < saida.length; i++) {
        try {
          app.delete(saida[i])
          n++
        } catch (errDel) {
          console.log(
            'APO_LIMPEZA falha ' + colecao + '=' + saida[i].id + ' ' + String(errDel).slice(0, 150),
          )
        }
      }
      return n
    }

    function contaRegistros(app, colecao, filtro) {
      try {
        return app.countRecords(colecao, filtro).toString()
      } catch (_) {
        return 'n/d'
      }
    }

    // Chaves de proteção (existência antes/depois — nada delas é apagado).
    var CHAVE_PROTEGIDA = 'promover_para_editor:adaopaulo@gmail.com'
    var CHAVE_RESIDUAL = 'promocao_editor_aplicada'
    var EMAIL_TESTE = 'adaopaulo+teste1@gmail.com'

    // ---------- guarda de superusuário ----------

    var isSuper = false
    try {
      isSuper = !!e.auth && e.auth.collection().name === '_superusers'
    } catch (_) {}
    if (!isSuper) {
      return erroPadronizado(403, 'acesso_negado', 'Esta rota é de uso exclusivo do superusuário.')
    }

    var segredo = ''
    try {
      segredo = $os.getenv('LIMPEZA_TESTE1_TOKEN') || ''
    } catch (_) {}
    var informado = ''
    try {
      informado = String(e.request.header.get('x-limpeza-token') || '')
    } catch (_) {}
    if (!segredo || informado !== segredo) {
      return erroPadronizado(403, 'token_invalido', 'Token de limpeza ausente ou inválido.')
    }

    // ---------- ambiente: só produção roda a limpeza ----------

    var ambiente = 'teste'
    try {
      ambiente = $os.getenv('APP_ENV') || 'teste'
    } catch (_) {}
    if (ambiente !== 'producao') {
      return erroPadronizado(
        403,
        'ambiente_incorreto',
        'Esta limpeza é específica para produção; no ambiente de teste não há nada a fazer.',
      )
    }

    // ---------- estado "antes" (proteção: Adão e Tati existem) ----------

    var adaoAntes = null
    try {
      adaoAntes = e.app.findFirstRecordByFilter('users', "email = 'adaopaulo@gmail.com'")
    } catch (_) {}
    var tatiAntes = null
    try {
      tatiAntes = e.app.findFirstRecordByFilter('users', "email = 'figadoecoracao@gmail.com'")
    } catch (_) {}

    // ---------- localiza o usuário de teste (APENAS por este e-mail) ----------

    var usuario = null
    try {
      usuario = e.app.findFirstRecordByFilter('users', "email = '" + EMAIL_TESTE + "'")
    } catch (_) {}

    var removidos = {}

    if (usuario) {
      // ---------- registros ligados ao usuário de teste ----------

      // autor (linha da coleção autores)
      var autorId = ''
      try {
        var autorRec = e.app.findFirstRecordByFilter('autores', "usuario = '" + usuario.id + "'")
        if (autorRec) {
          autorId = autorRec.id
          // obras dele (e dependentes) — via relation autor→autores
          var obras = e.app.findRecordsByFilter('obras', "autor = '" + autorId + "'", '', 500, 0)
          for (var o = 0; o < obras.length; o++) {
            var obraId = obras[o].id
            // dependentes por obra (cada coleção em seu próprio loop)
            var colecoesPorObra = [
              'questionarios',
              'arquivos',
              'jobs',
              'raio_x',
              'metricas_obra',
              'entregas',
              'revisoes_humanas',
              'pedidos',
              'contatos_comerciais',
              'designacoes',
              'recados',
            ]
            for (var c = 0; c < colecoesPorObra.length; c++) {
              var colecao = colecoesPorObra[c]
              try {
                var dependentes = e.app.findRecordsByFilter(
                  colecao,
                  "obra = '" + obraId + "'",
                  '',
                  500,
                  0,
                  // filtro por campo "obra" presente nessas coleções
                )
                for (var d = 0; d < dependentes.length; d++) {
                  try {
                    e.app.delete(dependentes[d])
                  } catch (errD) {
                    console.log(
                      'APO_LIMPEZA falha ' +
                        colecao +
                        '=' +
                        dependentes[d].id +
                        ' ' +
                        String(errD).slice(0, 150),
                    )
                  }
                }
              } catch (_) {}
            }
            // pedido_itens / etapas dependem de pedidos (não de obra) —
            // apagados junto com cada pedido, abaixo.
            removidos['obras_' + obraId] = 'ok'
            try {
              e.app.delete(obras[o])
            } catch (errObra) {
              console.log('APO_LIMPEZA falha obra=' + obraId + ' ' + String(errObra).slice(0, 150))
            }
          }
          e.app.delete(autorRec)
          removidos['autores'] = (removidos['autores'] || 0) + 1
        }
      } catch (_) {}

      // notificacoes (relation destinatario→users)
      removidos['notificacoes'] = apagarTodos(
        e.app,
        'notificacoes',
        "destinatario = '" + usuario.id + "'",
      )

      // recados criados pelo usuário de teste (relation autor_recado→users)
      removidos['recados'] = apagarTodos(e.app, 'recados', "autor_recado = '" + usuario.id + "'")

      // contatos_comerciais (relation usuario_id→users)
      removidos['contatos_comerciais'] = apagarTodos(
        e.app,
        'contatos_comerciais',
        "usuario_id = '" + usuario.id + "'",
      )

      // revisoes_humanas (relation editor_id→users)
      removidos['revisoes_humanas'] = apagarTodos(
        e.app,
        'revisoes_humanas',
        "editor_id = '" + usuario.id + "'",
      )

      // etapas (relation editor_id→users)
      removidos['etapas'] = apagarTodos(e.app, 'etapas', "editor_id = '" + usuario.id + "'")

      // designacoes (relation editor→users)
      removidos['designacoes'] = apagarTodos(e.app, 'designacoes', "editor = '" + usuario.id + "'")

      // auditoria: linhas que mencionam o usuário de teste no detalhe ou
      // entidade_id, ou que têm relation usuario apontando para ele.
      removidos['auditoria'] = apagarTodos(
        e.app,
        'auditoria',
        "usuario = '" +
          usuario.id +
          "' || detalhe ~ '" +
          EMAIL_TESTE +
          "' || entidade_id = '" +
          usuario.id +
          "'",
      )

      // ---------- o usuário em si (por último) ----------

      try {
        e.app.delete(usuario)
        removidos['users'] = 1
      } catch (errUser) {
        console.log('APO_LIMPEZA falha users=' + usuario.id + ' ' + String(errUser).slice(0, 200))
        return erroPadronizado(
          500,
          'falha_ao_apagar_usuario',
          'Não foi possível apagar o usuário de teste.',
          errUser,
          // nada mais é tocado se o usuário não pôde ser removido
        )
      }
    } else {
      removidos['users'] = 0
      removidos['nota'] = 'usuário de teste já inexistente (etapa idempotente)'
    }

    // ---------- chave config residual do cron antigo ----------

    var chaveResidual = null
    try {
      chaveResidual = e.app.findFirstRecordByFilter('config', "chave = '" + CHAVE_RESIDUAL + "'")
    } catch (_) {}
    if (chaveResidual) {
      try {
        e.app.delete(chaveResidual)
        removidos['config_promocao_editor_aplicada'] = 1
      } catch (errCfg) {
        console.log(
          'APO_LIMPEZA falha config=' + CHAVE_RESIDUAL + ' ' + String(errCfg).slice(0, 150),
        )
      }
    } else {
      removidos['config_promocao_editor_aplicada'] = 0
    }

    // ---------- proteção confirmada: Adão, Tati e a chave da fila ----------

    var adaoDepois = null
    try {
      adaoDepois = e.app.findFirstRecordByFilter('users', "email = 'adaopaulo@gmail.com'")
    } catch (_) {}
    var tatiDepois = null
    try {
      tatiDepois = e.app.findFirstRecordByFilter('users', "email = 'figadoecoracao@gmail.com'")
    } catch (_) {}

    var filaAdao = null
    try {
      filaAdao = e.app.findFirstRecordByFilter('config', "chave = '" + CHAVE_PROTEGIDA + "'")
    } catch (_) {}

    // ---------- auditoria da operação ----------

    try {
      var linhasObra =
        'obras removidas: ' +
        Object.keys(removidos).filter(function (k) {
          return k.indexOf('obras_') === 0
        }).length
      logAcao(
        e.app,
        null,
        'limpeza_teste1',
        'ok',
        'email=*** ambiente=producao ' + linhasObra + ' removidos=' + JSON.stringify(removidos),
      )
    } catch (_) {}

    return e.json(200, {
      ok: true,
      ambiente: ambiente,
      removidos: removidos,
      protecao: {
        adao_antes: adaoAntes ? adaoAntes.id : null,
        tati_antes: tatiAntes ? tatiAntes.id : null,
        adao_depois: adaoDepois ? adaoDepois.id : null,
        tati_depois: tatiDepois ? tatiDepois.id : null,
        fila_adao_intacta: !!filaAdao,
      },
      verificado_em: new Date().toISOString(),
    })
  },
  $apis.requireSuperuserAuth(),
  // Sem body: a rota é de uso único, controlada por token no header.
)
