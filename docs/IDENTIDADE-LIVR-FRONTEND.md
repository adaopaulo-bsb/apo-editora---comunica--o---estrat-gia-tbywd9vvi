# Identidade Editora Livr — candidata isolada

Esta proposta de interface **não é publicação nem decisão de registro de marca ou domínio**. A mudança deverá permanecer em rascunho até análise de possível conflito de identidade editorial e nova autorização. O domínio atual continua apoeditora.com.br; nenhuma configuração ou destino muda.

## Marca

Referência previamente escolhida: primeira proposta do mockup “Mockups de Identidade LIVR Audiovisual”, de 17/12/2026: LIVR preto, símbolo sonoro amarelo após R (representa o O de Livro), ondas amarelas à direita, EDITORA espaçado, creme, slogan “Para ler. Para ouvir. Para todos.”. Arquivo de referência localizado por título/descrição na Library; pixels não puderam ser lidos nesta tarefa por limitação de escopo de anexos. SVG reconstruído de acordo com a descrição confirmada, não apresentado como reprodução pixel a pixel. Símbolo não é botão de reprodução. Identidade principal em `src/lib/identidade.ts` e `public/logo/livr.svg`; derivados raster para prévia social, PDF e ícones mantêm URLs tradicionais. Sem dependências adicionais nem fontes remotas no SVG.

## Escopo e auditoria

- Marca em cabeçalho, rodapé, título estático e por rota, metadados sociais, textos institucionais, áreas privadas de audiolivro, contato e avaliação. Nome acessível da ligação inicial “Editora Livr, página inicial”; logotipo decorativo dentro da ligação, slogan em parágrafo independente para manter correspondência de nome visível/acessível.
- Resumos TXT, HTML acessível independente e PDF local do Raio-X e nomes de arquivos locais adotam identidade Livr. A proteção, estrutura textual, filtros e permissões não mudam. O PDF continua o formato visual conhecido; não se declara PDF certificado/acessível por esta mudança.
- Metadata author, iniciativa da APO Comunicação & Estratégia no rodapé, atribuição histórica 2026 da obra e capas/originais/identidade Imagem Acústica preservados.
- Valor armazenado “Publicar com a APO” permanece idêntico às versões anteriores; apenas o rótulo visível é “Publicar com a Editora Livr”; evitar migrar dados neste trabalho.
- Chaves localStorage/data-apo-reduzir-movimento, coleções apo*audio*\*, componentes internos, nomes de arquivos antigos referenciados pelas URLs (logo/apo-pdf.jpg), domínio, rotas, env e IDs continuam históricos/técnicos. Imagens de logo antigo não usadas permanecem no acervo.
- Pendências deliberadamente fora da interface: `pocketbase/hooks/apo_audiolivros.js` (remetente e texto de avisos), `avisos_autor.js` (remetente/textos de notificação), `auth_guard.js` (mensagem erro), `jobs_processor.js` (prompts de IA), `rotas.js` (identificador de serviço e mensagens), dados existentes e configuração de e-mails. Não alterados. Antes de lançamento avaliar autorização, consistência de marca, dados e testes isolados dessas rotas.
- Não alterar banco, storage, hooks, migrações, integração, Skip, domínio, configurações, credenciais ou histórico. Comparar diff remoto contra main antes de qualquer decisão futura de publicação. Revalidar site com AMAWeb e tecnologias assistivas reais depois de uma marca/domain final estáveis.

- Ajuste de contraste de foco solicitado após achado manual: apenas `.botao-pop:focus-visible` usa anel escuro/creme e cor do sistema em forced-colors. Nenhum outro indicador de foco foi alterado.
- Botão flutuante Menu conserva a âncora #topo e encaminha o foco ao cabeçalho com tabindex=-1; Tab segue a ordem natural. Usa o mesmo anel bicolor.
