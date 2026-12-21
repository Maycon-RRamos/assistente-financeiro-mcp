# Assistente Financeiro Inteligente

Projeto desenvolvido como desafio prático da DIO, com o objetivo de criar um assistente financeiro conversacional utilizando Inteligência Artificial, MCP e dados fictícios para consultas e análises financeiras.

## 1. Cenário do projeto

O projeto simula a necessidade de uma pessoa que deseja acompanhar sua vida financeira de maneira simples e organizada, consultando contas, saldos, transações e padrões de gastos por meio de um assistente inteligente.

A proposta é facilitar a interpretação das informações financeiras e permitir que o usuário faça perguntas em linguagem natural.

## 2. Objetivo do assistente

O assistente foi planejado para responder perguntas como:

- Quais contas estão cadastradas?
- Qual é o saldo inicial de cada conta?
- Quais transações foram realizadas?
- Quais são os principais gastos?
- Existem padrões de despesas que merecem atenção?
- Como estão distribuídas as movimentações financeiras?

## 3. Fontes de dados

O projeto utiliza dados fictícios para simular um ambiente financeiro.

A base local `mock_data.json` contém:

- 4 contas fictícias.
- 4 saldos iniciais.
- 140 transações.
- 35 transações por conta.

As contas representam diferentes categorias:

- Conta corrente (Checking).
- Cartão de crédito (Credit Card).
- Financiamento imobiliário (Mortgage).
- Investimento para aposentadoria (401k).

Os dados são exclusivamente demonstrativos e não representam informações financeiras reais.

## 4. Integração MCP

O projeto utiliza o conceito de Model Context Protocol (MCP), que permite conectar modelos de Inteligência Artificial a ferramentas e fontes externas de informação.

### Pluggy Docs

Foi utilizada a integração MCP da Pluggy para consultar documentação relacionada a integrações financeiras e Open Finance.

Endpoint de referência:

`https://mcp.pluggy.ai/mcp`

### Plaid Sandbox

O Plaid Sandbox foi utilizado como referência para o ambiente de testes financeiros, com dados fictícios.

A configuração envolve Client ID, Sandbox Secret e o servidor MCP local.

**Observação:** a configuração e a exploração do ambiente foram realizadas, mas não foi confirmada a execução de consultas reais de contas e transações por meio das ferramentas do Plaid. Os relatórios documentados neste projeto utilizam a base local fictícia.

## 5. Funcionalidades desenvolvidas

O aplicativo foi elaborado no Lovable com uma interface conversacional em português.

A proposta inclui:

- Apresentação das contas financeiras.
- Visualização de saldos.
- Consulta de transações.
- Análise de movimentações.
- Identificação de padrões de gastos.
- Interação por perguntas em linguagem natural.
- Apresentação organizada das informações financeiras.

## 6. Desenvolvimento do aplicativo

O desenvolvimento da interface foi realizado utilizando o Lovable, com auxílio de Inteligência Artificial.

O processo envolveu a elaboração de instruções para criação do aplicativo, organização das funcionalidades, ajustes na interface e apresentação das informações.

## 7. Melhoria implementada

Como melhoria, foi organizada uma base de dados fictícia com quatro categorias de contas e 140 transações, permitindo testar a apresentação de informações financeiras e a elaboração de relatórios.

Essa estrutura possibilita explorar diferentes cenários de análise e demonstrar o funcionamento da proposta do assistente.

## 8. Tecnologias utilizadas

- Inteligência Artificial.
- Model Context Protocol (MCP).
- Plaid Sandbox.
- Pluggy Docs MCP.
- Lovable.
- Python.
- JSON.
- GitHub.

## 9. Aplicativo

Aplicativo desenvolvido no Lovable.

**Link de acesso:** inserir aqui o endereço público do aplicativo publicado.

## 10. Evidências

As capturas de tela do desenvolvimento e dos resultados estão organizadas na pasta `Evidencias` deste repositório.

As imagens documentam as consultas, tabelas, relatórios e telas do aplicativo.

## 11. Avisos importantes

- Todas as informações financeiras utilizadas são fictícias.
- O projeto possui finalidade exclusivamente educacional e demonstrativa.
- O Plaid Sandbox é um ambiente de testes, não representando contas bancárias reais.
- O projeto não deve ser utilizado para operações financeiras reais.
- Chaves de API, senhas, credenciais e tokens não devem ser publicados no GitHub.

---

**Projeto desenvolvido como parte de um desafio educacional da DIO.**
