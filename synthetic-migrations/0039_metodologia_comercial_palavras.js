// V9 aditiva: somente após backup recuperável, homologação e autorização.
// NÃO reaplicar a histórica 0034a, nem alterar 0037/0038.
migrate((app) => {
  const versao = 'v2_palavras'
  const servicos = app.findCollectionByNameOrId('servicos')
  const precos = app.findCollectionByNameOrId('tabela_precos')
  const parametros = app.findCollectionByNameOrId('parametros_orcamento')
  const itens = app.findCollectionByNameOrId('pedido_itens')
  const metricas = app.findCollectionByNameOrId('metricas_obra')
  const garantir = (col, name, field) => {
    if (!col.fields.getByName(name)) col.fields.add(field)
  }
  const text = (name, max = 100) => new TextField({ name, max })
  const int = (name) => new NumberField({ name, onlyInt: true, min: 0 })
  for (const col of [servicos, precos]) {
    const f = col.fields.getByName('unidade')
    if (!f || f.type() !== 'select') throw new Error('Schema de unidade incompatível: ' + col.name)
    f.values = Array.from(new Set(f.values.concat(['mil_palavras', 'projeto'])))
    app.save(col)
  }
  garantir(precos, 'versao_metodologia', text('versao_metodologia'))
  garantir(precos, 'tipo_precificacao', text('tipo_precificacao'))
  garantir(precos, 'fonte_referencia', text('fonte_referencia', 500))
  garantir(precos, 'data_referencia', text('data_referencia', 10))
  app.save(precos)
  garantir(itens, 'versao_calculo', text('versao_calculo'))
  garantir(itens, 'unidade_snapshot', text('unidade_snapshot'))
  garantir(itens, 'base_quantidade', int('base_quantidade'))
  garantir(itens, 'taxa_base_centavos', int('taxa_base_centavos'))
  garantir(itens, 'preco_referencia_id', text('preco_referencia_id'))
  app.save(itens)
  garantir(metricas, 'versao_contagem', text('versao_contagem'))
  app.save(metricas)
  // Inserção única; interrompe em estado parcial/duplicação, não corrige silenciosamente.
  if (app.findRecordsByFilter('tabela_precos', 'versao_metodologia = {:v}', '', 1, 0, {v:versao}).length ||
      app.findRecordsByFilter('parametros_orcamento', "chave = 'metodologia_precificacao_v2'", '', 1, 0).length)
    throw new Error('V9 já presente ou parcial; conferir histórico, não reaplicar.')
  const agora = new Date().toISOString().replace('T',' ')
  const antes = new Date(Date.parse(agora.replace(' ','T'))-1).toISOString().replace('T',' ')
  const linhas = [
    ['parecer_ate_60k', 'fixo', 'faixa', 35000, 55000],
    ['parecer_60k_120k','fixo','faixa',55000,80000],
    ['parecer_acima_120k','fixo','a_partir',80000,0],
    ['preparacao_nivel_1','mil_palavras','faixa',2000,3000],
    ['preparacao_nivel_2','mil_palavras','faixa',3500,5000],
    ['preparacao_nivel_3','mil_palavras','faixa',6000,9000],
    ['diagramacao','pagina','faixa',400,600],
    ['capa','projeto','faixa',40000,65000],
    ['ebook_epub','projeto','faixa',15000,30000],
    ['impressao','exemplar','cotacao',0,0],
    ['taxa_isbn_cbl','fixo','referencia_externa',2860,2860],
    ['taxa_ficha_cbl','fixo','referencia_externa',6860,6860],
  ]
  for(const [codigo,unidade,tipo,min,max] of linhas){
    const externo=tipo==='referencia_externa'
    const registros=app.findRecordsByFilter('servicos','codigo = {:codigo}','',2,0,{codigo})
    if ((!externo && (registros.length !== 1 || !registros[0].getBool('ativo'))) || (externo && registros.length))
      throw new Error('Catálogo V9 incompatível: '+codigo)
    const atuais=app.findRecordsByFilter('tabela_precos',
      "servico_codigo = {:codigo} && ativo = true && (vigente_ate = '' || vigente_ate >= {:agora})",
      '',0,0,{codigo,agora})
    if(atuais.length>1 || atuais.some(r=>r.getString('vigente_de')>=agora))
      throw new Error('Vigência ambígua/futura: '+codigo)
    if(externo && atuais.length) throw new Error('Taxa externa já cadastrada: '+codigo)
    for(const antigo of atuais){antigo.set('vigente_ate',antes);app.save(antigo)}
    if(!externo){
      const s=registros[0]
      s.set('unidade',unidade)
      // Não existe valor único contratável para faixa, a_partir ou cotação; legado
      // preco_centavos não é fonte de tarifa v2. A proposta conserva seus totais.
      s.set('preco_centavos',0)
      app.save(s)
    }
    const p=new Record(precos)
    p.set('servico_codigo',codigo);p.set('unidade',unidade);p.set('tipo_precificacao',tipo)
    p.set('versao_metodologia',versao);p.set('preco_min_centavos',min);p.set('preco_max_centavos',max)
    p.set('vigente_de',agora);p.set('ativo',true)
    if(externo){p.set('fonte_referencia','https://www.cblservicos.org.br/precos/');p.set('data_referencia','2026-12-27')}
    app.save(p)
  }
  const p=new Record(parametros)
  p.set('chave','metodologia_precificacao_v2');p.set('valor',versao)
  p.set('descricao','Contagem integral de palavras; mil_palavras proporcional. Parecer integralmente abatido na mesma proposta com preparação, miolo e capa.')
  app.save(p)
}, () => { throw new Error('Rollback destrutivo bloqueado. Restaurar ponto banco + storage com procedimento aprovado.') })
