# Revisão funcional independente (pré-homologação)

## Correções e limites

- Raio-X: 60.000 caracteres correspondem a aproximadamente 33 laudas de 1.800 caracteres com espaços; esse é o limite padrão, e não o limiar real de uma configuração modificada, nem a paginação da edição final. Sem promessa de prazo.
- Raio-X é automatizado. A alteração conjunta do título do exemplo de ajuste em interfaces, PDF e HTML está pendente, pois o envio de um arquivo preexistente foi bloqueado pela revisão de segurança. Para preservar a consistência, nenhuma versão do título foi alterada nesta candidata parcial. A candidata integral foi testada apenas localmente.
- A aceitação da solicitação de e-mail pelo serviço não equivale à entrega da mensagem. Um erro de consulta não significa ausência de resultado, e conta sem confirmação não recebe indicação de disparo não realizado. Confirmação concluída e atualização de sessão são estados distintos.
- Minha Área: falha de consulta não exibe falsa lista vazia; opção de tentar novamente e foco no título. O botão de detalhes indica expansão e controla identificador único. Conteúdo fechado não participa de comandos de foco.
- Portfólio: Contos e Crônicas são categorias distintas. Nenhum outro livro ou tratamento visual foi alterado.

## Evidências esperadas

- Testes de cópia e dados sintéticos para os fluxos acima, incluindo links malformados e expirados, falha no serviço, confirmação sem atualização local, falha e reenvio, falhas sucessivas de consulta até resultado disponível, disclosure pelo teclado, foco e downloads. O fixture bloqueia todas as conexões externas e intercepta as APIs locais.
- Regressão de storage e auditoria axe nas jornadas já existentes; largura 320 e desktop, contraste, foco, relação de estados e eventuais inconclusivos registrados separadamente.
- Os testes automatizados não certificam acessibilidade. Permanecem os testes manuais com softwares leitores de tela reais (NVDA, VoiceOver, TalkBack), análise do contraste em fundos complexos e verificação humana dos pontos de foco.

Nenhuma alteração em backend, migrações, serviços de e-mail, IA, preço, política de cotas ou dados reais. Sem publicação, sem alteração da configuração da produção. A validação de envio/recebimento de mensagens do servidor real e de geração real do resultado permanece fora deste escopo.
