// Aditiva: preserva pedidos, preços e demais dados existentes. Novos serviços
// sem preço permanecem sob cotação.
migrate(
  (app) => {
    const obras = app.findCollectionByNameOrId('obras')
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    const dono =
      "@request.auth.id != '' && @request.auth.verified = true && (@request.auth.role = 'admin' || @request.auth.role = 'editor' || obra.autor_id = @request.auth.id || (obra.autor_id = '' && obra.autor.usuario = @request.auth.id))"
    const col = new Collection({
      name: 'apo_orcamentos',
      type: 'base',
      listRule: dono,
      viewRule: dono,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'obra', type: 'relation', collectionId: obras.id, maxSelect: 1, required: true },
        { name: 'autor', type: 'relation', collectionId: users.id, maxSelect: 1, required: true },
        { name: 'editor', type: 'relation', collectionId: users.id, maxSelect: 1 },
        { name: 'chave_aberta', type: 'text', max: 30 },
        {
          name: 'estado',
          type: 'select',
          values: ['solicitado', 'validado', 'ajustes', 'aceito', 'recusado'],
          maxSelect: 1,
          required: true,
        },
        { name: 'revisao', type: 'number', onlyInt: true, min: 1, required: true },
        { name: 'estimativa', type: 'text', max: 45000, required: true },
        { name: 'proposta', type: 'text', max: 45000 },
        { name: 'comentario', type: 'text', max: 4000 },
        { name: 'validade', type: 'date' },
        { name: 'respondida_em', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    col.addIndex('idx_apo_orcamento_aberto', true, 'chave_aberta', "chave_aberta != ''")
    app.save(col)
    const catalogo = app.findCollectionByNameOrId('servicos')
    const adicionais = [
      ['ilustracao', 'Ilustração', 3],
      ['ebook_epub', 'Conversão e preparação de e-book', 4],
      ['audiolivro', 'Produção de audiolivro', 4],
    ]
    adicionais.forEach(([codigo, nome, camada]) => {
      if (app.findRecordsByFilter('servicos', 'codigo = {:codigo}', '', 1, 0, { codigo }).length)
        return
      const s = new Record(catalogo)
      s.set('codigo', codigo)
      s.set('nome', nome)
      s.set('camada', camada)
      s.set('unidade', 'fixo')
      s.set('ativo', true)
      s.set('descricao', 'Sob cotação, conforme escopo e validação editorial.')
      app.save(s)
    })
    // Preserva valor individual negociado e regras legadas. O novo fluxo só cria
    // pedidos depois do aceite do autor, dentro de uma transação.
  },
  () => {
    throw new Error('Rollback destrutivo bloqueado: preserve propostas e pedidos.')
  },
)
