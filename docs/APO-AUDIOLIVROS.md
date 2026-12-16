# APO Audiolivros — integração editorial (revisão 3 — candidata à produção)

## Escopo e segurança

- Área pública: serviço sob consulta, sem preço ou prazo inventados.
- Editor > obra > APO Audiolivros: prepara um roteiro simulado, com original
  preservado (o texto digitado), direção por bloco, contexto vizinho e reserva
  conservadora. Salvar um roteiro usa **zero créditos**; não há síntese no portal.
- O editor pode importar um MP3 já produzido e revisado (até 25 MB), inclusive
  a crônica piloto original, sem precisar gerar novamente. A ação explícita
  "Enviar versão ao autor" torna essa versão visível apenas à equipe editorial
  e ao autor daquela obra. Não disponibiliza o áudio na página pública.
- Autor > Minha área > obra: escuta protegida, download, aprovação ou pedido de
  ajustes por versão. Cada resposta é única. Nova versão = novo registro.
- Roteiros internos nunca são listados para autores. A voz e a chave ficam
  no laboratório local, não em variáveis VITE\_, no código, no JSON exportado
  ou no GitHub. Não copiar arquivos privados para o repositório.
- O orçamento acumulado de 7.000 créditos continua sendo controlado pela
  SQLite do lab. A reserva no portal é por lote, a 1 por caractere de texto
  e contexto; não representa uma cobrança. O laboratório valida fator,
  saldo e teto antes de autorizar. Não alterar o banco ou o .env.
- Não é um serviço automático em servidor: o navegador não acessa localhost
  de um visitante. O laboratório é o motor local, e a ponte é Python.
- Backup do PocketBase antes de aplicar qualquer migração. A migração
  0035 cria somente duas coleções; não modifica registros ou campos das
  coleções existentes. Rollback destrutivo bloqueado; se necessário,
  reverter a interface e preservar as coleções. Não reexecutar migrações antigas
  em uma instância que já as tenha aplicado.
- `.env`, `.skip.config.json`, `package.json`, demais hooks e automações da APO Editora original permanecem intactos. Não copiar configurações da Homologação. Credenciais ficam exclusivamente no gerenciador de segredos / laboratório.

## Fluxo GitHub → Skip (não publicar até aprovação)

1. Revisar a nova PR em branch isolada, mantendo a main e a versão publicada.
   A PR 57 anterior fica como referência, não mesclar ambas.
2. **O Preview do projeto original compartilha o banco de produção.** A homologação funcional de 15/12/2026 ocorreu no projeto e repositório independentes APO Editora — Homologação, nunca no Preview original. Não criar dados fictícios nem aplicar migrações de teste no original.
3. A 0035 preserva IDs e registros quando as duas coleções já existem; se apenas uma existir, interrompe sem excluir. A 0036 é aditiva, reforça verificação de e-mail e reconcilia os índices de roteiro e entrega, incluindo chave de envio única por obra. Duplicatas legadas devem bloquear a migração, nunca motivar exclusão automática. Conferir o histórico e schema real com backup antes de sincronizar; não executar history-sync, down ou excluir coleções.
4. A CI usa uma instância PocketBase própria, portas loopback, banco temporário,
   usuários fictícios e MP3 de silêncio para testar permissões. A versão
   0.26.6 é referência de API, não confirmação da versão instalada no Skip.
   A fixture NÃO é migração de produção. Não importar tests/fixtures ao Skip.
5. O novo aviso interno é emitido após persistir a entrega. O e-mail genérico
   só é permitido se APO_AUDIO_EMAIL_ENABLED=true e SMTP_HOST estiver
   configurado. Não configurar essas variáveis para homologação. Não contém
   título de obra, manuscrito, comentário ou áudio. O e-mail permanece
   desativado por padrão até configuração autorizada.
6. Verificar resultados de CI, build, permissões e a versão real do servidor
   antes de aprovar. Testes de fixture não equivalem ao schema completo do Skip.
   Após autorização explícita: backup verificável do PocketBase e de arquivos,
   revisar o diff final, mesclar, sincronizar e publicar manualmente no Skip.
   Não há deploy automático nesta PR.
7. A chave de envio impede repetir a mesma tentativa de upload no formulário.
   Não impede publicar intencionalmente uma versão nova do mesmo arquivo.
   Em erros incertos, confira o histórico antes de selecionar o arquivo de novo.

## Windows — ponte para o laboratório existente

1. Salvar os três arquivos da pasta tools/ juntos em uma nova pasta local,
   por exemplo C:\APO-Audiolivros-Lab\ponte. Não mover nem apagar o laboratório.
2. Iniciar o Laboratório 1.2.1 pelo INICIAR.bat habitual; manter a janela
   preta aberta. A ponte usa exclusivamente 127.0.0.1:8765 (sem proxy e
   sem redirecionamento) e não lê o .env.
3. Na ficha de obra, baixar o JSON de um roteiro. Use dois cliques em
   SIMULAR_ROTEIRO.bat e selecione o JSON. A ponte valida o original, parâmetros
   e reserva, executa o lote no modo simulado e registra o histórico local.
   Nenhum MP3 é produzido. Em caso de erro, confira a janela e histórico.
4. O modo real está disponível separadamente em PRODUZIR_ROTEIRO.bat,
   **não utilizar na homologação simulada**. Exige autorização de produção,
   conferência de histórico e saldo, exibe a voz validada pelo laboratório
   e pede AUTORIZO em maiúsculas. Bloqueia repetição do mesmo roteiro, lote
   ativo/incerto, alteração de custo ou discrepância de conteúdo. O laboratório
   também aplica seu teto. Não repete POST após falha. Um erro pode significar
   crédito consumido: conferir a ElevenLabs antes de qualquer nova tentativa.
5. A produção real salva blocos MP3 e rastreabilidade em uma pasta nova ao
   lado do JSON. Montagem e escuta crítica permanecem sob controle da equipe.
   Voltar à ficha da obra e enviar somente a versão montada e aprovada.
   **A crônica piloto já existente pode pular os passos 3 e 4.**
6. O JSON, MP3, rastreio, SQLite e .env ficam em local privado, fora do GitHub.
   O autor só recebe a versão selecionada no portal. Arquivos de obras longas
   devem ser divididos em capítulos para o limite de 25 MB por entrega.
   Os roteiros do portal são lotes de até 7.000 caracteres simples e 7.000
   créditos de reserva contextual, cada bloco até 3.000 caracteres. Colchetes
   literais no original exigem revisão manual antes de incluir tags.

## Testes

- node --test tests/apo_audio.test.cjs (modelo de migração, hooks simulados,
  controles e cálculo de reserva).
- python -m unittest discover -s tests -p test_ponte.py
- Para testar a ponte com o laboratório ORIGINAL em cópia isolada, definir
  APO_TEST_LAB com o caminho até lab.py da v1.2.1. O teste substitui a
  comunicação ElevenLabs por uma função proibitiva, usa uma SQLite
  temporária, roda o HTTP loopback, verifica 0 créditos e recusa repetição.
- Os testes mockados não substituem ensaio com PocketBase real e build Vite.
  A compatibilidade documental das APIs PocketBase e parâmetros TTS foi conferida
  na documentação oficial; seed não garante repetição determinística.
  Ver: https://pocketbase.io/docs/js-migrations/ ,
  https://pocketbase.io/docs/files-handling/ ,
  https://pocketbase.io/docs/js-routing/ ,
  https://elevenlabs.io/docs/api-reference/text-to-speech/convert .

- Para executar o ensaio PocketBase real isolado, instalar o binário oficial
  PocketBase 0.26.6, definir APO_POCKETBASE_BIN para o caminho absoluto
  do binário e rodar python tests/pocketbase_isolado.py. Sem secret, conta real
  ou rede ElevenLabs. A CI também tenta o build completo com pnpm.
- Não instalar dependências nem executar testes a partir de uma pasta com dados
  de produção. O script cria os diretórios em pasta temporária e copia apenas
  os hooks e migrações relevantes.

## Evidências e critérios antes de publicar

- Homologação: commit `7b05815eabb576a6dd6863b9ce96a1b41fd3be06`; [CI final isolada](https://github.com/adaopaulo-bsb/apo-editora---homologa--o-bkar1a6ly/actions/runs/49673041729) (build e PocketBase real aprovados). Roteiro de três blocos simulado com 0 créditos; MP3 técnico fictício entregue, reproduzido integralmente e aprovado pelo autor fictício; aprovação persistiu após atualização da página.
- Erro `Invalid module` resolvido colocando o planejador puro dentro da callback registrada pelo hook. Não instalar `hooks/lib/apo_audio.js` nem `hooks/package.json` no Skip. A migração duplicada histórica 0034a era particular da cópia, não faz parte da candidata.
- A cópia desabilitava propositalmente e-mail e automações de IA editorial. Esses bloqueios NÃO são transferidos; a produção mantém os serviços existentes. O novo aviso de áudio é interno por padrão, com e-mail opt-in somente se autorizado.
- A versão candidata permanece em PR, sem merge, sincronização ou deploy automático. Antes do merge/sync: conferir backup recuperável do banco e storage (arquivos), histórico/coleções e saúde do backend original; se não for possível confirmar, parar e informar o bloqueio. Antes de publicar: revisar build, migrações aplicadas, regras e hooks sem criar dados reais, e obter aceite expresso. Não consumir ElevenLabs nesta fase.
