# INFODIP - Concluir & Voltar

Script de usuário para agilizar a navegação e a individualização de eleitores no INFODIP.

**Autor:** Ramon Machado  
**Versão:** 2.8.0  
**Licença:** MIT

## Instalação

Instale o Tampermonkey e abra o [arquivo do script](https://raw.githubusercontent.com/wiltonramon/infodip-concluir-e-voltar/main/infodip-concluir-e-voltar.user.js) para instalá-lo. Desative versões anteriores para evitar conflitos.

## Funcionamento

- Na caixa de entrada, o botão **Processar** abre a próxima comunicação pendente. Se a caixa estiver comprovadamente vazia, o aviso é exibido imediatamente.
- Na página de detalhes, **Concluir & Voltar** retorna à caixa de entrada e abre a próxima comunicação.
- Atalho: `Shift + Alt + Backspace`.
- O formulário de individualização é acionado automaticamente quando a comunicação é aberta pelo fluxo do script. O primeiro resultado visível é pré-selecionado se ainda não houver uma seleção. Um aviso único de seis segundos informa a abertura e a pré-seleção e solicita a revisão dos dados. O aviso é removido ao fechar ou ocultar o modal. Os tempos podem ser ajustados na constante TEMPOS no início do script. A busca do link é silenciosa e termina imediatamente se a página indicar INDIVIDUALIZAÇÃO já realizada. Nenhum formulário é confirmado ou enviado automaticamente.
- No modal, **Confirmar individualização** fica à direita de **Cadastro Eleitoral**. Revise o eleitor selecionado antes de clicar. O atalho aciona o botão original do INFODIP e preserva as validações do sistema.
- Avisos verdes indicam sucesso, amarelos indicam atenção e vermelhos indicam erro.

## Espelhamento no Greasy Fork

Use o endereço permanente da versão na branch `main` como URL de origem do script:

```text
https://raw.githubusercontent.com/wiltonramon/infodip-concluir-e-voltar/main/infodip-concluir-e-voltar.user.js
```

O repositório é a fonte do código. As atualizações devem incrementar `@version`. O script não fixa URLs de atualização antigas do Greasy Fork.

## Testes de regressão

Execute com Node.js, sem instalar dependências:

```sh
node --check infodip-concluir-e-voltar.user.js
node tests/regression.cjs
```

Os testes simulam o DOM e a navegação, sem acessar o INFODIP real.

## Licença

[MIT](LICENSE).
