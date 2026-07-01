# MG Multas IA Roteiro — v23 com Cérebro do chefe

Aplicação em Next.js 15 para criar roteiros, textos na tela e legendas no estilo da MG Multas, com PostgreSQL/Supabase, Prisma, TailwindCSS e OpenAI.

## O que mudou nesta versão

- O Cérebro padrão continua limpo para vocês criarem uma base nova e controlada.
- O ZIP de conversas do ChatGPT do chefe foi analisado e transformado em material útil para ensino.
- Foram extraídos 60 exemplos aprovados/relevantes de roteiro, legenda, carrossel, story e encenação.
- Foram criadas 12 regras de estilo a partir das correções e padrões recorrentes do chefe.
- Foi criado o comando `npm run brain:import-boss` para importar esse material no Cérebro.
- A importação de exports do ChatGPT agora lê arquivos divididos como `conversations-000.json` e `conversations-001.json`.
- A IA parou de usar mensagens brutas de importação como exemplo. Ela usa apenas exemplos marcados como `approved_example`, reduzindo sujeira e economia de tokens.
- O histórico enviado ao modelo foi reduzido para as últimas 12 mensagens da conversa, em vez de puxar histórico antigo demais.
- A seção de sugestões/insights de redes sociais foi removida da interface.
- Correções feitas no chat continuam virando aprendizados automáticos.

## Rodar o projeto localmente

Entre na pasta do projeto e rode:

```cmd
npm install
npm run db:generate
npm run db:push
npm run db:seed
npm run brain:reset
npm run brain:import-boss
npm run dev
```

Abra:

```txt
http://localhost:3000
```

## Se o projeto já estava funcionando

Se você já tinha `.env`, copie o mesmo `.env` para a pasta nova antes de rodar os comandos.

O comando abaixo limpa o Cérebro antigo, mas preserva modelos e chats:

```cmd
npm run brain:reset
```

Depois importe o material extraído dos chats do chefe:

```cmd
npm run brain:import-boss
```

## .env recomendado

```env
DATABASE_URL="sua_url_do_supabase"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

OPENAI_API_KEY="sua_chave_openai"
OPENAI_MODEL="gpt-5.5"
OPENAI_TRANSCRIBE_MODEL="gpt-4o-mini-transcribe"

PRISMA_DEBUG="false"
```

## Como o Cérebro funciona agora

O Cérebro tem três fontes principais:

1. Regras curtas cadastradas manualmente.
2. Exemplos aprovados extraídos dos chats do chefe.
3. Aprendizados automáticos das correções feitas no chat.

A IA não lê tudo em toda resposta. Ela busca poucos itens relevantes para economizar tokens e manter o resultado mais fiel ao pedido atual.

## Como ensinar a IA pelo chat

Funciona assim:

1. A IA gera um roteiro.
2. O chefe corrige no chat, por exemplo: “está jurídico demais, começa pela cena real”.
3. A IA refaz a resposta.
4. O sistema salva um resumo da correção como aprendizado automático.
5. Nas próximas respostas parecidas, esse aprendizado pode ser puxado para o prompt.

Esse aprendizado não faz fine-tuning. Ele é uma memória interna do projeto, mais barata e mais fácil de controlar.

## Como alimentar melhor daqui para frente

Evite jogar conversas inteiras no Cérebro.

Melhor formato de exemplo aprovado:

```txt
Tema: multa por chinelo
Modelo: Informativo
O que o chefe gostou: começa pela situação real, usa termo técnico e fecha com virada prática
Roteiro aprovado:
[cole o roteiro]
```

## Regras importantes

- O modelo selecionado continua sendo a estrutura principal.
- O Cérebro complementa o estilo, mas não deve virar um prompt gigante.
- A IA não deve inventar artigo, valor, pontos, suspensão, medida administrativa ou resultado.
- Se faltar dado jurídico, ela deve dizer que precisa analisar o auto ou a notificação.
- No modo Legenda, ela deve gerar somente legenda.
