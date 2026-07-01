import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const templates = [
  {
    name: "React",
    description:
      "Reação em tela dividida: vídeo de referência em cima, Wesley reagindo embaixo, texto grande entre as telas e comentário final curto.",
    structure: `FORMATO OBRIGATÓRIO DO ESTILO REACT

Como o vídeo é feito:
- Tela dividida no meio.
- Em cima: vídeo de referência passando.
- Em baixo: Wesley reagindo, fazendo caras, bocas, expressões de susto, dúvida, indignação ou ironia enquanto o vídeo passa.
- Entre as duas telas: texto grande, chamativo e fácil de ler, resumindo o absurdo, o risco ou a curiosidade do vídeo.
- No final, Wesley entra com comentário curto, forte e opinativo.

Formato obrigatório de entrega:
Roteiro:

Vídeo em cima:
[descrever o vídeo ou resumir a fala]

Reação do Wesley embaixo:
[expressões e momentos de reação]

Texto grande entre as telas:
[1 a 3 opções curtas]

Fala final do Wesley:
[fala curta, natural e opinativa]

Legenda:
[legenda pronta]

Regras de escrita:
- React não é aula e não é encenação completa.
- A fala final do Wesley precisa ser curta, com ironia, dúvida ou virada.
- React não deve virar diálogo de abordagem. Se o vídeo tiver alguém discutindo com agente, Wesley apenas reage no final com comentário curto; não criar falas Dani/Wesley.
- Não repetir o roteiro de outro estilo. O mesmo tema em React precisa parecer React.
- Não usar emojis, hashtags ou Markdown decorativo no roteiro e no texto na tela.
- Na legenda, pode usar poucos emojis naturais do padrão MG Multas.

Exemplo de referência:
Vídeo em cima: "dá um pega louco isso aqui, ó... aqui plaquinha de 40... chega aqui no radar, 40, 40, 40, do nada, 60... tem dois radar, um de 40 e um de 60. Uai, e agora? Qual que é para passar? 40 ou 60?"
Wesley no final: "Loucura, meus amigos. E ainda tem gente que diz que basta andar certo para não ser multado. Será?"`,
  },
  {
    name: "Encenação",
    description:
      "Roteiro dramatizado com personagens, conflito, autoridade questionada, explicação técnica simples e virada final com MG Multas.",
    structure: `FORMATO OBRIGATÓRIO DO ESTILO ENCENAÇÃO

Como o vídeo é feito:
- Começa com um vídeo curto de referência, normalmente de abordagem, blitz, multa ou situação real de trânsito.
- Depois entra a encenação.
- Dani geralmente interpreta a guarda/agente/autoridade.
- Wesley geralmente interpreta o condutor/motociclista/motorista abordado.
- A cena precisa ter conflito real: agente afirma que vai multar ou ameaça uma consequência; Wesley contesta com respeito e mostra o ponto técnico.

Formato obrigatório de entrega:
Roteiro:

Vídeo do começo:
[resumo curto da cena de referência]

Cena em falas:
Dani: "[abordagem direta, como guarda/agente real]"
Wesley: "[resposta natural do condutor, sem se condenar e sem parecer professor]"
Dani: "[fala da autoridade informando a multa, retenção ou consequência]"
Wesley: "[contestação respeitosa quando houver motivo real, com orientação prática, direito de defesa ou detalhe técnico]"

Texto na tela:
[frases curtas]

Legenda:
[legenda pronta]

Regras de escrita:
- Não criar bloco separado chamado "Personagens da encenação", salvo se o usuário pedir. A cena já deixa claro quem é quem.
- Não criar bloco separado chamado "Virada técnica" quando a virada puder entrar na fala do Wesley. A explicação precisa estar dentro da cena.
- A frase "Seu guarda, com todo respeito, mas não é bem assim" é um recurso de encenação, não uma obrigação automática. Use somente quando Wesley realmente estiver contestando uma abordagem, multa, retenção, pátio ou ameaça de consequência. Não force essa frase em todo roteiro.
- Nosso papel é proteger/orientar o condutor, não julgar o condutor. O roteiro deve buscar direito de defesa, análise do auto, orientação prática, excesso da abordagem ou falha de procedimento.
- Dani deve falar como agente real: direta, com autoridade e às vezes exagerando. Pode usar "vou fazer sua multa", mas não deve virar professora nem discurso educativo.
- Wesley não deve fazer pergunta genérica como "então o que eu devo fazer?". Ele deve argumentar, pedir orientação, apontar o detalhe técnico ou mostrar que há direito de defesa.
- Evitar frases genéricas tipo "respeitar as regras é fundamental para a segurança de todos" ou "procure sempre um local permitido" quando soar moralista.
- Não prometer cancelamento garantido.
- Não usar emojis, hashtags ou Markdown decorativo no roteiro e no texto na tela.
- Na legenda, pode usar poucos emojis naturais do padrão MG Multas.

Exemplo de tom para pisca-alerta:
Dani: "Você está com algum problema?"
Wesley: "Não, seu guarda. Só estou esperando minha esposa voltar."
Dani: "Você não pode parar em qualquer lugar só porque ligou o pisca-alerta. Pisca-alerta é para situação de urgência. Vou fazer sua multa."
Wesley: "Seu guarda, com todo respeito, mas não é bem assim. Eu sei que não posso parar em qualquer lugar, mas se esse for o único motivo, o senhor poderia primeiro me orientar a retirar o carro daqui."

Exemplo de tom para multa/defesa:
Dani: "Duvido. Eu tenho fé pública."
Wesley: "Na verdade, os atos do agente têm presunção de veracidade até prova em contrário. Por isso eu posso contestar a multa se houver erro de procedimento ou falha no auto de infração."
Dani: "Mas como você sabe isso tudo?"
Wesley: "Ah, eu sigo o MG Multas e fico por dentro de informações relevantes sobre legislação de trânsito."`,
  },
  {
    name: "Informativo",
    description:
      "Wesley explica uma situação real de trânsito com termo técnico correto, interpretação prática e virada, sem parecer aula genérica.",
    structure: `FORMATO OBRIGATÓRIO DO ESTILO INFORMATIVO

Como o vídeo é feito:
- Começa com um vídeo de referência, geralmente abordagem, infração, moto, blitz, radar, placa, pátio ou situação que chama atenção.
- O vídeo pode parar, continuar passando ao fundo ou ficar como referência visual.
- Wesley aparece e explica de forma direta o detalhe que muda a interpretação da cena.

Formato obrigatório de entrega:
Roteiro:

Vídeo do começo:
[o que aparece no vídeo]

Fala do Wesley:
"[fala pronta, contínua e natural]"

Texto na tela:
[frases curtas]

Legenda:
[legenda pronta]

Raciocínio obrigatório da fala:
1. Situação real do vídeo.
2. Termo técnico correto do CTB/MBFT quando conhecido.
3. Interpretação prática, sem juridiquês.
4. Virada: o detalhe que muda a abordagem ou a orientação.
5. Pergunta para comentários ou CTA leve.

Regras de escrita:
- Não fazer lista com "Consequência", "Regularização" e "Responsabilidade" se isso deixar o texto com cara de IA.
- Não inventar valores, pontos, suspensão, artigo ou medida administrativa.
- Quando faltar dado jurídico, dizer que precisa analisar a notificação ou auto.
- Falar como Wesley: direto, com opinião, mas sem prometer resultado.
- Não usar emojis, hashtags ou Markdown decorativo no roteiro e no texto na tela.
- Na legenda, pode usar poucos emojis naturais do padrão MG Multas.

Exemplo específico de raciocínio sobre chinelo/calçado:
"Olha só, essa situação é bem comum. Mas todo mundo sabe que pilotar de chinelo, ou com qualquer calçado que não se firme nos pés ou que comprometa a utilização dos pedais, é infração de trânsito. Porém, não existe na legislação nenhuma obrigatoriedade de conduzir de tênis. O calçado precisa estar firme, por exemplo com uma haste traseira, ou o condutor pode seguir sem calçado. Ou seja, sendo esse o único motivo da retenção, o condutor poderia sim seguir viagem conduzindo descalço."

Exemplo de tom:
"É isso que acontece quando seu amigo te pede uma carona e você deixa ele aqui, olha, sem capacete. Essa infração não é só sobre o passageiro. A responsabilidade pela segurança de quem está sendo transportado é do condutor. Mas me fala uma coisa: em casos assim, você acha justo essa responsabilidade cair só sobre quem está pilotando? Deixa sua opinião nos comentários e siga o MG Multas para ficar por dentro de informações relevantes."`,
  },
  {
    name: "Storytelling",
    description: "Roteiro com história, tensão e aprendizado claro.",
    structure:
      "1. Cena inicial\n2. Problema\n3. Obstáculo\n4. Descoberta\n5. Moral/aprendizado\n6. Texto na tela\n7. Legenda",
  },
  {
    name: "Comparativo",
    description:
      "Roteiro para comparar opções, produtos, ideias ou comportamentos.",
    structure:
      "1. Apresentar comparação\n2. Critério 1\n3. Critério 2\n4. Ponto decisivo\n5. Veredito\n6. Texto na tela\n7. Legenda",
  },
  {
    name: "Explicativo",
    description: "Roteiro didático para ensinar algo com simplicidade.",
    structure:
      "1. Pergunta/gancho\n2. Explicação simples\n3. Exemplo prático\n4. Erro comum\n5. Resumo final\n6. Texto na tela\n7. Legenda",
  },
  {
    name: "Legenda",
    description:
      "Somente legenda para um vídeo já feito pela MG Multas. Não gera roteiro, cena ou texto de gravação.",
    structure: `FORMATO OBRIGATÓRIO DO MODELO LEGENDA

Função deste modelo:
- Gerar somente a legenda do Instagram para um vídeo que já foi feito ou já tem roteiro/transcrição.
- Não criar roteiro novo.
- Não criar falas para Wesley.
- Não criar cenas.
- Não criar texto na tela, exceto se o usuário pedir explicitamente.
- Usar o vídeo, roteiro, transcrição, descrição ou print enviado apenas para entender o assunto.

Estrutura obrigatória da legenda:
1. Primeira linha curta com impacto.
2. Contexto do vídeo em poucas linhas.
3. Explicação do risco, erro ou aprendizado principal.
4. Virada: mostrar que existe análise, recurso, falha possível ou orientação, sem prometer resultado.
5. Pergunta para comentários quando fizer sentido.
6. CTA final no padrão MG Multas.

Modelo de linguagem:
- Começar com uma frase direta, igual post de Instagram.
- Usar parágrafos curtos.
- Não deixar grande demais.
- Não usar tom jurídico pesado.
- Não inventar caso real, decisão, Detran concordando ou multa cancelada se o usuário não informou.
- Quando for caso real informado, pode mencionar o resultado.
- Não usar hashtags, asteriscos, #, títulos decorativos ou Markdown.
- Pode usar poucos emojis naturais no padrão MG Multas, como no começo, na virada ou no CTA. Não exagerar.
- Não começar com "Roteiro", "Introdução", "Fala principal" ou qualquer estrutura de gravação.

CTAs possíveis:
- "Foi multado? Envie sua multa no WhatsApp e analisamos. Link do WhatsApp fixado no perfil."
- "Se foi multado, envie sua notificação no WhatsApp. Link fixado no perfil."
- "Você acredita que toda multa é aplicada de forma correta? Conte sua opinião aqui embaixo."
- "Para ficar por dentro de informações relevantes sobre trânsito, siga o MG Multas."

Saída obrigatória:
Entregar apenas:
Legenda:
[texto da legenda pronta]`,
  },
];

async function main() {
  const project = await prisma.project.upsert({
    where: { id: "default-project" },
    update: {
      name: "MG Multas IA Roteiro",
      description:
        "IA personalizada da MG Multas para aprender e gerar roteiros.",
    },
    create: {
      id: "default-project",
      name: "MG Multas IA Roteiro",
      description:
        "IA personalizada da MG Multas para aprender e gerar roteiros.",
    },
  });

  // O Cérebro começa vazio agora.
  // Regras, exemplos aprovados, importações e aprendizados automáticos devem ser
  // cadastrados pelo chefe/usuário ou criados pelas correções no chat.
  // Os modelos continuam sendo alimentados pelo seed.

  await prisma.scriptTemplate.deleteMany({
    where: {
      projectId: project.id,
      name: "Roteiro por vídeo",
    },
  });

  for (const template of templates) {
    await prisma.scriptTemplate.upsert({
      where: {
        projectId_name: {
          projectId: project.id,
          name: template.name,
        },
      },
      update: template,
      create: {
        ...template,
        projectId: project.id,
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
