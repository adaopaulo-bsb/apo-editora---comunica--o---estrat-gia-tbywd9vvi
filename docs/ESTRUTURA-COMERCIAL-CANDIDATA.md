# Estrutura comercial pós-revisão editorial — candidata isolada de 27/12/2026

## Escopo e isolamento

A partir da main pós-publicação da revisão editorial v0.0.233 (commit `c0291072487cc032742346c08a0e19075b515bf7`, merge automático de `52b414a`), portar seletivamente apenas o delta comercial da PR69. Interface publicada, recursos de acessibilidade, rotas, texto editorial, consentimento do manuscrito, rótulos Minha Área/Orçamento audiolivro/Literatura inclusiva, filtro Jornalismo e testes/formatação da sincronização foram preservados. As PR65/66/67/69 permanecem histórico: não mesclar predecessoras isoladamente.
Não copiar a árvore HML, o banco, configurações, credenciais, rotina de teste
nativa, e-mail de captura HML, nem forçar o modo de IA simulado em produção.
O Preview do projeto original usa o banco de produção. Não sincronizar,
mesclar em main, aplicar migrações ou publicar sem autorização e backup
integral recuperável do banco e dos arquivos. Esta candidata é de código.

- Orçamento da obra: selecionar serviços, estimar sobre catálogo vigente,
  validar pela equipe, aceitar/recusar/pedir ajustes; pedidos somente no
  aceite transacional. O fluxo existente de registro manual foi preservado,
  inicialmente em estado orçado, e exige valor total positivo.
- Nenhum pagamento, cobrança, comunicação por e-mail ou geração de áudio
  foi acrescentado. Avisos do novo fluxo são internos. A geração local de
  briefing para audiolivros (PR 65) permanece independente, sem preço
  comercial nem dependência do Raio-X.
- Migração 0037: coleção nova de propostas, índices, regras de titularidade
  e conta verificada; se faltarem, serviços de ilustração, EPUB e audiolivro
  são adicionados sob cotação. **Não altera os preços/tabelas existentes.**
  O cálculo lê faixas vigentes no servidor. Desconto somente no pacote
  editorial completo conforme política anterior. Níveis N1/N2/N3 são
  alternativas. A página pública continua com valores publicados existentes;
  conferir a coerência entre esses textos e a tabela efetivamente vigente antes
  de publicar. Caso haja divergência, escolher correção editorial em etapa
  separada; não reconciliar tabelas automaticamente.
- Correção da cota de Raio-X: o campo autor estava na obra, não em raio_x.
  Contabiliza análises pelo titular atual (autor_id, com reserva legado via
  autores.usuario), e jobs em aberto de obras ainda sem resultado; evita
  duplicação da mesma obra inclusive depois de salvar v1. Decisão e inserção
  acontecem em uma transação; falha de consulta não libera o job. Vínculo
  com o arquivo recebido; nova consulta autenticada de cota e situação da
  obra não expõe outros autores. O upload fica preservado se a cota se esgotar.
- Extração integral: TXT lido do storage com encerramento de recursos;
  DOCX/PDF via conversor nativo existente, aceitando retorno string/markdown.
  Métricas de palavras, caracteres e laudas são vinculadas ao manuscrito
  atual; não se guarda texto na coleção de métricas. O trecho analisado pela
  IA permanece limitado pela configuração preexistente. Fronteiras do parecer
  harmonizadas com o texto aprovado na migração 0034 (até 60 mil, até 120 mil,
  acima de 120 mil). Nenhuma alteração do preço aprovado. Quando a extração
  falha, não cria extensão fictícia; a equipe confere a medida informada.
- O texto de autorização de envio esclarece que um trecho poderá passar por
  serviços de IA; não afirma retenção, compartilhamento ou política de
  privacidade que não tenham sido confirmados.

## Histórico de migração e condição de implantação

A conferência de produção após a publicação das revisões de interface e editorial registrou 25
coleções e 36 migrações, com contagens preservadas. O histórico inclui
as migrações canônicas 0035 e 0036; o arquivo
`pocketbase/migrations/0034a_0035_apo_audiolivros.js` existe no código, mas
não consta como aplicado no histórico real (conferência feita na etapa de
publicação da interface). O blob `aff5b03eab4e49d5908b2ca9d188c7a2a9a244b4`
permanece idêntico. Esse arquivo histórico não é um no-op nem é idempotente:
cria incondicionalmente duas coleções existentes e bloqueia rollback
destrutivo. Não reaplicar, remover, renumerar ou registrar artificialmente
como executado. A mera existência de 0035/0036 no histórico não garante que
um sincronizador não tente executar 0034a ainda não registrado. Antes de
qualquer implantação comercial, exigir um procedimento documentado e seguro
para sincronizar exclusivamente a nova migração aditiva 0037 sem reexecutar
0034a, e verificar backup recuperável do banco e arquivos e plano de
restauração; se não houver esse caminho, não sincronizar/publicar. Nenhuma
migração foi executada em produção nesta preparação.

O teste Node legado de áudio exige a ausência do arquivo histórico; 12/13
passaram na revisão anterior, com falha preexistente (arquivo idêntico à
main). A fixture real isolada de áudio passou migrações canônicas,
permissões, deduplicação e arquivo protegido. Não mascarar a falha antiga
nem excluir o arquivo para fazê-la desaparecer. Não alterar preço do
catálogo, cobranças, automações nem banco por esta entrega.

## Prevenção de conflito na sincronização

- Esta candidata nasce da main **depois** dos commits automáticos do Skip da
  versão publicada v0.0.233; a PR69 tinha outra base e não deve ser mesclada.
  Verificar imediatamente antes de qualquer autorização se o SHA da main e a
  versão publicada/Preview ainda correspondem à base atual. Se o Skip editar
  `.skip.config.json`, `package.json`, testes ou telas após a conferência,
  esperar a conclusão dos commits automáticos, comparar de novo e portar
  apenas o delta comercial. Nenhum force-push, revert de mudança editorial,
  substituição integral de arquivo ou checkout antigo para sincronizar.
- Conferência requerida antes do merge: comparar a main recém-sincronizada,
  a árvore da candidata, a versão do Preview e a versão pública. Confirmar
  os textos/rotas de interface já publicados, inclusive Minha Área,
  Orçamento audiolivro, Literatura inclusiva, filtro Jornalismo e formulário
  de briefing; confirmar que somente uma migração nova (0037) aparece no diff.
  Descrever diferenças novas do Skip antes de qualquer autorização adicional.
- A documentação oficial de migrações do [PocketBase](https://pocketbase.io/docs/js-migrations/) descreve execução automática dos arquivos ainda não registrados ao iniciar o serviço ou rodar `migrate up`, e permite escolher diretório via `--migrationsDir`. Não foi identificado suporte público equivalente no Skip nesta revisão; essa configuração do binário stock não implica autorização ou capacidade operacional do provedor. O ensaio exclusivamente sintético em `tests/pocketbase_migracao_seletiva.py` reproduz a pasta completa bloqueada versus seleção da 0037, seguida de nova falha se a pasta completa voltar a ser considerada; usar como evidência de risco, não como script de produção.
- A aplicação em produção precisa separar o novo código/editorial da mudança
  de esquema. A presença de 0034a sem registro no histórico impede presumir
  que uma sincronização automática selecionará somente 0037. A opção mais
  segura é **não sincronizar esta candidata** até confirmar, por procedimento
  oficial do provedor e ensaio em cópia integral isolada recuperável, que
  a seleção de migrações exclui 0034a. Não usar migração geral, history-sync,
  atualização direta da tabela de migrações, alteração renomeação/exclusão
  do arquivo histórico, rollback destrutivo ou rota de exportação improvisada.
- Antes de executar uma migração futura, verificar backup recuperável do
  banco **e** armazenamento de arquivos (manuscritos, áudios, anexos) com
  evidência de restauração em ambiente separado. Ensaiar a 0037 com schema
  e histórico representativos, confirmar que não altera preços/contagens
  preexistentes, e comparar coleções/tabelas/índices/regras e arquivos antes
  e depois. A fixture sintética isolada é útil, mas não substitui isso.
  Depois de aprovação expressa e procedimento confirmado, qualquer
  divergência, execução histórica inesperada ou alteração não autorizada
  deve interromper o fluxo antes de publicar. Sem confirmação operacional,
  a candidata permanece rascunho e a versão v0.0.233 funciona sem ela.

## Evidências e limites

- Testes unitários do motor usam valores de referência e documentos fictícios:
  11 cenários (fronteiras, níveis, cotação, abatimento, manipulação de preço,
  extração integral TXT/DOCX/PDF, falha de conversão).
- PocketBase 0.26.6 temporário, apenas fixture sintética: autor/editor/outro
  autor, revisão/aceite, permissões, duplicatas, pedidos, avisos internos,
  upload TXT real, cota e vinculação ao arquivo (titular novo e legado).
- Lint, TypeScript, regressões da PR65 e build com backend loopback; CI
  no branch repete esses testes e a auditoria Chromium/axe com interceptação
  local (sem submissão externa).
- A conversão nativa DOCX/PDF do Skip foi observada anteriormente em HML via
  backend; não constitui prova do seletor de arquivos no navegador, OCR,
  medição idêntica entre formatos nem de funcionamento em produção. Não
  normalizar espaços/quebras para fins comerciais sem política editorial
  definida: variações do extrator permanecem estimativas a conferir.
- A fixture local não representa o schema completo nem as extensões do Skip.
  Conferir numeração e schema real da migração 0037, tratamento do histórico 0034a, backup integral e
  restauração antes de integração. Não executar migrations de teste no
  painel original. Teste com usuários/tecnologia assistiva é necessário
  para afirmar conformidade, mas não impede construir a estrutura.
- Biblioteca, preços comerciais de novos audiolivros, checkout, pagamentos,
  novos títulos, revisão artística, domínio/marca e publicação estão fora
  deste branch e ficam para a sequência definida pelo responsável.


## Rebase isolado após identidade Editora Livr
- Base GitHub pós-restauração de marca: af0e4ba9fc76f24e72c1056049f205ef3bfbb588 (package 0.0.239). O responsável observou v0.0.242 publicada; conferir o SHA/árvore eficaz da revisão publicada, inclusive metadados do Skip, antes de qualquer sincronização. Se houve atualização adicional, rebase seletivo, sem substituir a main. Não sincronizar esta candidata apenas pela coincidência da marca.
- Aplique somente o delta comercial da PR72. Preservar identidade centralizada Editora Livr, slogan, logotipo, entidade jurídica APO, chaves e dados persistidos, textos/contratos de segurança, divulgação explícita do Raio-X, requisitos de foco e tratamento dos erros. O conflito de Raio-X mantém ambos o limite de cota e sinalização acessível do campo arquivo. Mantidos testes de identidade, P0, auditoria HTML/PDF e todos os estados novos; CI adiciona regressões comerciais. A migração 0037 é idêntica à candidata anterior; nenhum ajuste de preço, nenhum novo arquivo de migração histórica ou dados reais.
- A implantação continua bloqueada. Ensaio local anterior PocketBase 0.26.6 demonstrou que seleção persistente com 0035/0036/0037 e sem 0034a permite inicializar/reiniciar, mas pasta integral bloqueia; --automigrate=false não impede migrações pendentes. Ensaio separado em cópia sintética mostrou guard estrito que compara esquema lógico/físico após 0036 e recusa oito divergências; só faria no-op se idêntico, porém adicionaria 0034a ao histórico. Nenhum guard é implementado aqui; não modificar histórico sem autorização própria.
- [Skip Cloud](https://adaptaorg.zendesk.com/hc/pt-br/articles/50834905374619-Dominando-o-Skip-Cloud-Banco-de-Dados-e-Autentica%C3%A7%C3%A3o) documenta recuperação via suporte, armazenamento S3 compatível e exportação JSON via REST, mas sem backup integral self-service. [PocketBase](https://pocketbase.io/docs/going-to-production/) documenta que backups pb_data não incluem arquivos S3. Logo snapshot JSON ou ZIP de código não é backup recuperável; exigir confirmação de ponto consistente de banco+storage, escopo (auth, regras, histórico, arquivos), teste de restauração em ambiente isolado sem acesso externo; comparar histórico, IDs/esquema/rules, contagens e checksums, read-only, sem expor dados/segredos. Somente após sucesso e autorização realizar procedimento aprovado de migração. Não abrir rota ad hoc, elevar permissões, exportar dados reais nem usar history-sync.
