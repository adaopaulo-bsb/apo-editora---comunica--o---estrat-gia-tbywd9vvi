// Native Railway only. A ledger stores authorization/dispatch metadata, NOT
// manuscript text or provider responses. Reservations survive job deletion,
// crashes and provider timeouts; no application/author API access.
migrate((app) => {
  const col = new Collection({
    name: 'livr_ia_reservas', type: 'base',
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      {name:'job_ref',type:'text',required:true,max:80},
      {name:'obra_ref',type:'text',required:true,max:80},
      {name:'versao',type:'text',required:true,max:20},
      {name:'fase',type:'select',required:true,values:['principal','ajuste_literal'],maxSelect:1},
      {name:'dia_utc',type:'text',required:true,max:10},
      {name:'reservado_microusd',type:'number',required:true,onlyInt:true,min:1},
      {name:'limite_microusd',type:'number',required:true,onlyInt:true,min:1},
      {name:'estado',type:'select',required:true,values:['reservado','concluido','falha_incerta'],maxSelect:1},
      {name:'tokens_in',type:'number',onlyInt:true,min:0},
      {name:'tokens_out',type:'number',onlyInt:true,min:0},
      {name:'created',type:'autodate',onCreate:true,onUpdate:false},
      {name:'updated',type:'autodate',onCreate:true,onUpdate:true},
    ],
    indexes:[
      'CREATE UNIQUE INDEX idx_livr_ia_job_fase ON livr_ia_reservas (job_ref,fase)',
      'CREATE UNIQUE INDEX idx_livr_ia_obra_fase ON livr_ia_reservas (obra_ref,versao,fase)',
      'CREATE INDEX idx_livr_ia_dia ON livr_ia_reservas (dia_utc)',
    ],
  })
  app.save(col)
}, (_app) => {
  throw new Error('Ledger financeiro não deve ser removido; restaure backup verificado se necessário.')
})
