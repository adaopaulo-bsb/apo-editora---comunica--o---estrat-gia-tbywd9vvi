# APO Editora — auditoria de acessibilidade web (fase inicial)

Branch de revisão isolado. **Não publicar, mesclar ou declarar conformidade** sem homologação técnica, avaliação assistiva e aprovação da equipe.

## Referências e escopo

- Lei Brasileira de Inclusão (Lei nº 13.146/2015, art. 63): acessibilidade obrigatória em sítios de empresas brasileiras. https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm
- ABNT NBR 17225:2025, Acessibilidade em conteúdo e aplicações web: referência técnica nacional. https://www.gov.br/mdh/pt-br/assuntos/noticias/2025/marco/com-apoio-do-governo-federal-nova-norma-tecnica-da-abnt-e-instituida-para-impulsionar-acessibilidade-digital-no-brasil/
- WCAG 2.2 A e AA: meta técnica para páginas completas e processos completos. https://www.w3.org/TR/WCAG22/
- eMAG: referência complementar para a editora privada, obrigatório em seu âmbito governamental. https://www.gov.br/governodigitallogin/pt-br/acessibilidade-e-usuario/acessibilidade-digital/modelo-de-acessibilidade
- Avaliação W3C: ferramentas não substituem avaliação humana. https://www.w3.org/WAI/test-evaluate/

## Alterações desta fase

- Layout: salto à área principal, alvo de foco programático, foco escuro no menu e nome acessível do link flutuante.
- Navegação: foco na área principal em novas rotas SPA sem interferir na restauração de histórico, títulos por rota; 404 contém alvo de foco.
- Home: quantidade de resultados dos filtros anunciada em região de status.
- Minha área e Raio-X: foco de formulário contrastante; no Raio-X, etapas anunciadas, etapa corrente identificada e campos compatíveis com preenchimento automático de nome, e-mail e senha nova/atual.
- Diálogo: alvo de fechar ampliado, contraste do foco, espaço para título e margens no viewport estreito. Contato informa a abertura do WhatsApp.
- Confirmação de e-mail: remove landmark main aninhado; anuncia progresso/resultado.
- Nenhuma alteração em dados, autenticação backend, serviços comerciais, preço, conteúdo autoral ou produção.
- Teste unitário persistente: `node --test tests/accessibility-navigation.test.mjs`. Sete casos de navegação passaram em Node ao executar fonte e testes recuperados do branch via stdin. Não equivale a build, E2E ou teste com leitor de tela.

## Portão 1 — revisão de código e build de homologação

Em checkout limpo **deste branch**, não usar registros/manuscritos de clientes, credenciais de produção ou banco real. Não executar migrações ou notificações reais. Instalar dependências existentes conforme lockfile; executar `npm run lint`, `npm run build`, `node --test tests/accessibility-navigation.test.mjs`. Registrar logs, versão/commit e falhas, sem dizer que aprovou se alguma etapa não executou. Verificar integração com Skip em ambiente de homologação que reflita a base atual, sem sobrescrever o main nem homologação antiga.

## Portão 2 — testes automatizados e manuais

Executar Playwright + axe-core nas páginas (/; /#audiolivros; /audiolivros/como-funciona; /raio-x; /minha-area; obra autor/editor com fixtures; confirmação de e-mail com fixture; erro 404; modais de orçamento e contato). Auditar estados: aberto/fechado, vazio, carregando, erro, sucesso, foco, filtro, arquivo escolhido, validação. Zero violações automáticas não justificadas; revisar manualmente critérios não detectáveis, incluindo:

- Teclado: Tab/Shift+Tab, Enter/Space, Esc, setas; sem armadilha; link saltar aparece no foco; cada controle identificado, ordem coerente, foco visível e não encoberto pela navegação flutuante (2.1.1, 2.1.2, 2.4.1, 2.4.3, 2.4.7, 2.4.11).
- Texto normal >= 4,5:1; texto grande e controles/estados >= 3:1; verificar cada cor e fundo real, especialmente os padrões, mensagens e foco. Sem depender só de cor (1.4.1, 1.4.3, 1.4.11).
- Zoom 200%, largura 320 CSS px e espaçamento de texto; nenhum conteúdo essencial cortado, sobreposto ou horizontalmente rolado sem necessidade; alvos >=24 px conforme critério/exceções, preferir 44 px; verificar movimento reduzido (1.4.4, 1.4.10, 1.4.12, 2.5.8).
- Headings, landmarks, títulos, idioma, descrições de imagens, links e nomes programáticos. Menu, catálogo e modais devem manter ordem de leitura e ação.
- Formulários: rótulo e instrução clara, erros associados ao campo, status anunciados, foco orientado quando muda etapa, sem exigir memorização/transcrição para login; senha pode ser colada, gerenciador de credenciais funciona. Testar autenticação e reenvio com contas fictícias. Confirmar se o foco é restaurado depois de fechar modal.
- Revisar anexos PDF/e-book, transcrições e alternativas acessíveis; não publicar texto integral sem direitos.

## Portão 3 — leitor de audiolivros (não implementado aqui)

Criar página de reprodução sem depender de mouse ou voz: lista ordenada das crônicas, índice navegável, capítulos com títulos e números, controles nativos ou semânticos, play/pause, anterior/próxima, busca de capítulo, velocidade, volume, posição/tempo total, retomada; status anuncia mudança de capítulo apenas uma vez. Sem áudio automático. Arquivos M4B com capítulos e alternativa MP3 numerada/índice, interface offline que preserve navegação. Controle por voz do sistema operacional e comandos opcionais por microfone, com permissão explícita e alternativa por teclado; não consumir ElevenLabs por comando. Testar lista/controles com dispositivos reais.

## Portão 4 — pessoas e tecnologias assistivas

Matriz mínima: Windows + NVDA com Firefox e Chrome; macOS/iOS + VoiceOver/Safari; Android + TalkBack/Chrome. Pessoas cegas e com baixa visão devem conseguir, sem assistência visual, localizar obra, entender detalhes, escolher crônica, reproduzir/pausar/pular/retomar/baixar, acessar contato e identificar erros de formulário. Testar também navegação só por teclado e ampliação. Registrar navegador/sistema/leitor/versão, caso reproduzível, resultado e evidência. Bloqueios P0 impedem lançamento; não oferecer conformidade ou selo sem auditoria completa. Manter canal de relato de barreiras e política pública de acessibilidade com estado real.

## Entrega

Ao concluir a homologação, apresentar matriz critério × rota × evidência (passou/falhou/não aplicável/não testado), correções pendentes e avaliação por usuários. Fazer revisão humana e só então discutir integração e autorização de publicação.

## Continuação: áudio protegido e leitura ampliada

- O player de cada versão editorial tem nome próprio; ouvir/baixar, renovar acesso e aprovar/pedir ajustes identificam a versão. O acesso temporário e as regras de autorização existentes foram mantidos.
- Ao abrir o áudio pelo botão, o foco segue para o player quando o usuário ainda está nesse fluxo, sem reprodução automática. Mensagens de preparo/resultado e erros são anunciados; o comentário obrigatório recebe foco e descrição do erro.
- O teste Chromium inclui dois áudios e um roteiro fictícios; simula o token apenas em memória do navegador, sem solicitar áudio, alterar banco, enviar avaliações ou usar créditos. A auditoria agora inclui viewport intermediário de 640 CSS px, além de 1280 e 320.
- A cada estado captura-se a árvore semântica do conteúdo principal e mede-se a rolagem horizontal após aplicar o espaçamento de texto de WCAG 1.4.12. Isso não comprova a legibilidade de todos os elementos nem substitui o teste em zoom real e leitores de tela.
- O fluxo de download e os controles nativos do player com áudio real ainda requerem testes manuais em ambiente autorizado, com arquivos não publicados e dispositivo assistivo.

- Incluído controle de redução de animações no cabeçalho das páginas, acionável pelo teclado, indicado por estado pressionado e persistente no navegador; a preferência de movimento reduzido do sistema continua respeitada.

- A primeira execução ampliada (63 estados, zero violações axe) detectou quatro casos de rolagem horizontal em 320px sob espaçamento aumentado: página Como funciona e três etapas Raio-X. Ajustados encaixes flex/grid, quebra de palavras e etapas em duas colunas no celular; reexecutar antes de atestar correção.
