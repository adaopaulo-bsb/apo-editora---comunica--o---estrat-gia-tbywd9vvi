# APO Audiolivros — integração editorial (primeira entrega)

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
  no laboratório local, não em variáveis VITE_, no código, no JSON exportado
  ou no GitHub. Não copiar arquivos privados para o repositório.
- O orçamento acumulado de 7.000 créditos continua sendo controlado pela
  SQLite do lab. A reserva no portal é por lote, a 1 por caractere de texto
  e contexto; não representa uma cobrança. O laboratório valida fator,
  saldo e teto antes de autorizar. Não alterar o banco ou o .env.
- Não é um serviço automático em servidor: o navegador não acessa localhost
  de um visitante. O laboratório é o motor local, e a ponte é Python.
- Backup do PocketBase antes de aplicar qualquer migração. A nova migração
  0035 cria somente duas coleções; não modifica registros ou campos das
  coleções existentes. Rollback destrutivo bloqueado; se necessário,
  reverter a interface e preservar as coleções. Não reexecutar migrações antigas
  em uma instância que já as tenha aplicado.
- O portal existente tem arquivo .env versionado; não foi lido ou alterado.
  Conferir localmente que não há segredos nele e usar o gerenciador de variáveis
  do ambiente para credenciais, nunca o GitHub.

## Instalação em ambiente de teste (Skip/PocketBase)
1. Manter main e o site publicado intactos. Revisar a branch de integração.
2. Confirmar com o ambiente Skip o procedimento de importar esta branch
   ou aplicar seu diff a uma cópia de teste; o histórico do projeto não documenta
   sincronização automática GitHub -> Skip. Não presumir que publicar o commit
   atualiza o site. Fazer backup do banco e dos arquivos.
3. Aplicar migração 0035 e hooks no PocketBase de teste; verificar que ambas
   as coleções foram criadas e que o campo arquivo em apo_audio_entregas é
   protegido. Compilar o frontend com o gerenciador do projeto (ex.: pnpm
   install --frozen-lockfile e pnpm build, no ambiente real).
4. Autenticar como editor e selecionar uma obra de teste. Preparar um texto
   fictício com dois parágrafos e tags opcionais, confirmar direitos e salvar
   a simulação. Conferir valores e exportar roteiro. Testar duplicidade.
5. Autenticar como autor dessa obra e verificar que nenhum plano/rascunho
   aparece. Enviar MP3 de teste já existente com autorização; confirmar
   reprodução, download e pedido de ajuste. Carregar nova versão e aprovar.
   Tentar acesso cruzado com outro autor e deslogado, inclusive URL do
   arquivo protegido e rota de resposta. Ambos devem falhar.
6. Só após homologação do ambiente e aprovação da APO, levar para produção
   com backup e repetir testes de permissões. Não publicar exemplo de voz,
   obra ou áudio sem autorização para a finalidade concreta.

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
  A compatibilidade das APIs PocketBase e parâmetros TTS foi conferida
  na documentação oficial; seed não garante repetição determinística.
  Ver: https://pocketbase.io/docs/js-migrations/ ,
  https://pocketbase.io/docs/files-handling/ ,
  https://pocketbase.io/docs/js-routing/ ,
  https://elevenlabs.io/docs/api-reference/text-to-speech/convert .
