# Pertency: análise das Histórias de Usuário do PAI

> Leitura crítica do documento `Historia Usuario PAI.docx` (HU-01 a HU-37), cruzada com o que já está definido no Pertency: Cadastro de Estudante (incluindo Avaliação de Ingresso), Cadastro de Turma, Cadastro de Usuários, configuração central de ofertas, retificação da Avaliação de Ingresso e homepage de pendências.
>
> Terminologia do projeto: "PAI" (não "PEI"), "escolas especializadas" (não "APAE"), "Pedagogo(a)" no lugar de "Coordenação Pedagógica".
>
> As perguntas para o P.O estão separadas na seção 7.

---

## 1. O que é o PAI, segundo as histórias

O PAI (Plano de Atendimento Individualizado) é um **documento semestral com ciclo de vida**.

- **Chave única:** estudante + vínculo escolar + ano letivo + semestre. Só pode existir um PAI válido por chave.
- **Nunca é sobrescrito.** Cada semestre gera um PAI novo e independente, e os anteriores ficam preservados como histórico.
- **Princípio que resume o módulo:** *a interface simplifica a construção; o banco preserva a história; o PDF preserva a estrutura institucional (SEED).*

### 1.1 Estados (HU-36)

| De | Para | Quem |
|---|---|---|
| Em elaboração | Vigente | Pedagogo(a), após checagem de requisitos mínimos (HU-09) |
| Em elaboração | Cancelado (opcional) | Pedagogo(a) |
| Vigente | Em revisão | Pedagogo(a) ou profissional autorizado (HU-13) |
| Em revisão | Vigente | Pedagogo(a) valida a revisão (HU-19) |
| Vigente | Encerrado | Pedagogo(a), após checagem de pendências (HU-23/24) |

Encerrado não volta para Vigente. Um PAI Encerrado é só leitura, mas permite consulta, histórico, impressão e PDF.

### 1.2 Estrutura do documento

| Bloco | Conteúdo | Quem preenche | Histórias |
|---|---|---|---|
| Identificação | Estudante, escola, oferta, organização, turma, etapa, profissionais vinculados. **Só leitura**, vinda dos cadastros. Dado ausente vira pendência cadastral no módulo de origem, sem preenchimento paralelo. | Sistema | HU-01, HU-02 |
| Mapeamento | Potencialidades e Dificuldades (descritivos) | Professor, Pedagogo(a) | HU-03 |
| Família / Ação colaborativa | Encontros múltiplos: data, participantes, informações trazidas, prioridades, combinados | Professor autorizado, Pedagogo(a) | HU-04 |
| Objetivos | Objetivo individualizado com **ID permanente**, referência curricular por oferta, **nível do estudante** e **estratégia de ensino**. Cada objetivo pertence a um professor. | Professor responsável | HU-05 a HU-08 |
| Aprendizagem processual | Registros datados por objetivo: R / RP / NR + observação | Professor responsável | HU-11 |
| Ser / Fazer / Aprender / Pertencer | Síntese qualitativa, usada no acompanhamento e no fechamento | Equipe pedagógica | HU-20 |
| Contribuição multiprofissional | Data, profissional, função, contribuição, implicações, recomendações. Não altera objetivo. | Equipe multiprofissional | HU-21, HU-22 |
| Participantes / assinaturas | Para o PDF | Sistema | HU-26 |

### 1.3 A distinção central: acompanhamento × revisão (HU-12)

- **Registro processual** (R/RP/NR + observação) é rotina: não gera versão e não muda o status.
- **Alterar objetivo, nível ou estratégia** é **revisão formal**: exige o PAI em "Em revisão", preserva o valor anterior e o novo, e precisa da validação do Pedagogo(a) para voltar a Vigente.
- Objetivos **não são excluídos**, são **encerrados** com motivo, data e profissional (HU-18). Objetivos incluídos durante a vigência recebem ID novo e a marcação "inclusão posterior" (HU-17).

### 1.4 Permissões (HU-32 a HU-35, HU-22)

| Perfil | Pode | Não pode |
|---|---|---|
| Pedagogo(a) | Criar, ver tudo, validar, tornar Vigente, abrir e validar revisão, encerrar, gerar PDF | — |
| Professor (Regente 1, Regente 2, Arte, Educação Física) | Os próprios objetivos, nível, estratégia, registro processual, propor revisão | Editar bloco de outro professor, encerrar, alterar cadastro |
| Direção | Consultar, histórico, relatórios | Editar conteúdo pedagógico (salvo configuração) |
| Secretaria | Consultar quando autorizada | Editar campos pedagógicos |
| Multiprofissional | Contribuir, recomendar, consultar | Editar objetivo, nível, estratégia; encerrar |

### 1.5 Saída

PDF A4 no **modelo SEED**, preservando a sequência e as nomenclaturas do modelo, com ano, semestre, estudante, versão e data. O PDF **nunca trunca nem resume**: cresce em páginas quando o conteúdo passa do espaço do formulário físico (HU-26, HU-27).

### 1.6 Ordem proposta no documento

1. Estrutura base, permissões e estados (HU-01–04, 32–36)
2. Construção e vigência (HU-05–10)
3. Acompanhamento e revisão (HU-11–19)
4. Síntese, colaboração e histórico (HU-20–22, 30–31)
5. Fechamento e PDF SEED (HU-23–28)
6. Depois: continuidade (HU-29) e indicador de progresso (HU-37)

---

## 2. O que já encaixa no Pertency

1. **Avaliação de Ingresso → PAI.** A avaliação já registra potencialidades, dificuldades funcionais, necessidades educacionais, nível e áreas de apoio, e tem o bloco **"11. Orientações iniciais para o PAI"**. Hoje nada liga isso ao primeiro PAI do estudante.
2. **Contribuição multiprofissional (HU-21)** tem praticamente os mesmos campos das *contribuições complementares* da Avaliação de Ingresso (profissional, função, data, área, observações, implicações, recomendações). Dá para reaproveitar o componente e o padrão de tabela.
3. **Versionamento e imutabilidade.** O PAI segue o mesmo padrão definido na retificação da Avaliação de Ingresso: documento concluído é imutável, as versões são encadeadas, há justificativa e o PDF fica ligado à versão. Vale construir essa infraestrutura uma vez e usar nos dois módulos.
4. **Histórico e auditoria (HU-30/31).** O shell já tem o painel "Histórico de alterações".
5. **Homepage de pendências.** Ela foi desenhada para receber o PAI como **novos tipos de pendência** (`/lib/pendencias/tipos/*.ts`). O próprio documento do PAI já descreve vários: profissional ausente "sinalizado para Coordenação", dado ausente como pendência cadastral, requisitos que bloqueiam Tornar Vigente e Encerrar.
6. **Configuração central de ofertas.** A HU-06 (referência curricular por oferta) se apoia diretamente em `ofertas_config` + matriz curricular da turma.
7. **Profissionais da identificação.** Regente 1, Regente 2, Professor(a) de Arte e Professor(a) de Educação Física já são **funções do Cadastro de Usuário**. Regente 1 e Regente 2 têm as mesmas permissões; a distinção é a nomenclatura usada pelas escolas especializadas. A identificação do PAI pode montar a lista de profissionais a partir dos professores vinculados à turma, agrupados pela função de cada um.
8. **Navegação.** A sidebar já tem o item "Planejamentos". Falta decidir se o PAI é item próprio ou se fica dentro dele (ver P.O-12).

> Observação: o doc do projeto `Cadastro Usuários - História do Módulo Cadastro de Usuário` ainda cita só "Professor(a) Regente". Vale atualizá-lo para Regente 1 / Regente 2.

---

## 3. Lacunas entre as histórias e o modelo atual

| # | Lacuna | Situação atual no Pertency | O que é preciso |
|---|---|---|---|
| L1 | **Regente 1 / Regente 2 na turma** *(resolvida em parte)* | Já são funções do usuário, com as mesmas permissões. | Só confirmar a regra de composição: quantos professores de cada função uma turma pode ter, e como o PAI exibe quando falta um (ver P.O-1). |
| L2 | **Pedagogo(a) da turma** | Regra 15 de Usuários: Coordenação/Pedagogo(a) não precisa de vínculo com turma. | Definir o "pedagogo(a) de referência" da turma (campo na turma ou vínculo próprio). |
| L3 | **Semestre** | A turma tem ano letivo e datas de início e término. Não há calendário com semestres. | Calendário do ano letivo com semestres (datas), base para o PAI e para pendências como "PAI do semestre não criado". |
| L4 | **Etapa/seriação do estudante** | No EF a etapa é de seleção múltipla na turma, e etapa individual em Dados escolares está fora do escopo. | Decidir o que o PAI mostra: as etapas da turma ou uma etapa individual (que reabre o tema). |
| L5 | **Catálogo de referência curricular** | A matriz guarda componentes (EF) e campos/direitos/eixos (EI). Habilidades/objetivos do EF e objetivos curriculares da EJA provavelmente não estão modelados. | Catálogo de habilidades por componente/eixo (BNCC / Referencial Curricular do Paraná), versionado. |
| L6 | **RLS por autoria** | Hoje só `administrador` grava. | O PAI é o primeiro módulo com escrita por linha e por autoria (o professor só grava os próprios objetivos). Precisa de um plano técnico próprio antes de tudo. |
| L7 | **Perfis multiprofissionais** | Usuários tem Administrador, Direção, Secretaria, Pedagogo(a), Regente 1, Regente 2, Arte e Educação Física. A Avaliação fala em "profissionais complementares", mas sem função própria. | Criar funções (Psicologia, Fonoaudiologia, TO, Fisioterapia, Serviço Social…) ou um perfil genérico com área. |
| L8 | **Terminologia** | O documento usa "Coordenador(a) Pedagógico(a)". | Padronizar como "Pedagogo(a)" na interface. |

---

## 4. Casos de borda não cobertos

1. **Transferência ou desligamento com PAI Vigente.** Não há transição para isso. Sugestão: status "Interrompido" (só leitura, com motivo e data), disparado pelo fluxo de transferência em Dados escolares.
2. **Troca de turma no meio do semestre.** Mudam os profissionais vinculados. A RN-HU02-03 congela a identificação só no encerramento. Falta dizer se a identificação acompanha a turma atual e o que acontece com os objetivos dos professores que saem.
3. **Professor que sai da turma ou é inativado.** Os objetivos de autoria dele ficam órfãos. Falta uma regra de **transferência de responsabilidade** (por exemplo, de um Regente 1 que sai para quem assume a função).
4. **"Propor revisão" (HU-32)** é citado, mas não tem história. Hoje só o Pedagogo(a) inicia revisão.
5. **Registro processual durante "Em revisão"** não está especificado. Se for bloqueado, a rotina trava.
6. **Família que não comparece.** A HU-09 exige a seção Família para Tornar Vigente. Sem "tentativa de contato registrada", o PAI fica preso.
7. **Revisão sem alteração.** Se o Pedagogo(a) abre a revisão e ninguém muda nada, falta dizer se pode "cancelar revisão" e voltar a Vigente.
8. **Fim do semestre com PAI ainda Em elaboração.** Não há transição Em elaboração → Encerrado nem regra para o caso.
9. **Estudante com mais de um vínculo no mesmo período** (a chave inclui vínculo). É raro, mas a interface precisa saber qual vínculo mostrar.
10. **Edição simultânea.** Dois professores editam blocos diferentes ao mesmo tempo, o que é fácil. O caso difícil é Pedagogo(a) e professor no mesmo objetivo.

---

## 5. Oportunidades de design de serviço

> O blueprint do semestre (documento visual separado) detalha esta seção em etapas × atores.

### 5.1 A jornada é o semestre, não a tela
O documento descreve muito bem o **objeto** PAI, mas pouco a **rotina** das pessoas que o constroem. O blueprint mostra onde cada ator entra, o que o sistema faz nos bastidores e onde o processo trava.

### 5.2 O registro processual é o ponto de contato mais frequente e o mais pesado
A HU-11 pede, para cada registro, estudante → objetivo → data → R/RP/NR → observação. Para um professor de Arte ou de Educação Física com várias turmas, isso não se sustenta.
**Proposta: "modo aula".** A turma inteira na tela com os objetivos **do componente do professor**, um toque em R/RP/NR por estudante, observação opcional e data do dia por padrão. Mobile-first. Esse é o fator que mais decide se o PAI vira documento vivo ou só cumprimento de prazo.

### 5.3 Abertura de semestre em lote
A HU-01 cria um PAI por vez, e o Pedagogo(a) abre dezenas no início de cada semestre.
**Proposta:** "Abrir PAIs da turma X para 2027/1", com uma prévia de quem está apto e quem está bloqueado e por quê (sem turma, sem vínculo, PAI já existente). As mensagens de bloqueio da HU-01 viram uma lista acionável.

### 5.4 O primeiro PAI começa da Avaliação de Ingresso
No Mapeamento do primeiro PAI, um **painel lateral de referência** com potencialidades, dificuldades, necessidades e "Orientações iniciais para o PAI" da avaliação concluída. É só consulta: nada é copiado sem ação do usuário. Segue a lógica da HU-29 e respeita a imutabilidade da avaliação.

### 5.5 O PAI entra na homepage como novos tipos de pendência

| Tipo sugerido | Condição | Resolve | Acompanha |
|---|---|---|---|
| `pai_nao_criado` | Estudante ativo com turma, sem PAI no semestre vigente | Pedagogo(a) | Direção |
| `pai_elaboracao_parada` | Em elaboração há X dias [PROVISÓRIO] | Pedagogo(a) | Direção |
| `objetivo_incompleto` | Objetivo sem nível ou sem estratégia | Professor dono | Pedagogo(a) |
| `objetivo_sem_registro` | Objetivo ativo sem registro processual há X dias [PROVISÓRIO] | Professor dono | Pedagogo(a) |
| `revisao_aguardando_validacao` | PAI Em revisão com alterações salvas | Pedagogo(a) | — |
| `objetivo_sinal_revisao` | N registros NR seguidos no mesmo objetivo [PROVISÓRIO] | Professor dono | Pedagogo(a) |
| `pai_encerramento_proximo` | Faltam X dias para o fim do semestre e o PAI não está encerrado | Pedagogo(a) | Direção |
| `pai_profissional_ausente` | Turma do PAI sem professor numa função esperada (ex.: sem Regente 1) | Administrador | Pedagogo(a) |
| `pai_pendencia_cadastral` | Dado da identificação ausente no cadastro de origem | Secretaria / Administrador | Pedagogo(a) |

No painel lateral do professor ("Sua turma"), entra "objetivos sem registro nesta semana". A HU-37 (progresso) é a versão por documento da mesma lógica, e acerta ao não mostrar percentual pedagógico.

### 5.6 A família vê o resultado
No MVP a família não edita, mas pode **receber** os combinados e um resumo em linguagem acessível (impresso ou link). Isso fecha o ciclo da HU-04, que hoje registra só o lado da escola. A "ciência da família" já existe como padrão na Avaliação de Ingresso.

### 5.7 "Pertencer"
Um dos quatro eixos da HU-20 conversa diretamente com o nome da marca. Merece destaque visual no produto e no PDF.

---

## 6. Onde cabe IA

**Princípio para todos os itens:** a IA sugere, o profissional aceita ou edita, e o aceite é auditado ("sugerido por IA, aceito por Ana Souza · Pedagoga"). Nada clínico, nada de diagnóstico, e nenhum texto final é gravado sem ação humana. Mesma lógica da HU-29.

| # | Oportunidade | Momento | Valor |
|---|---|---|---|
| IA1 | **Rascunho de objetivos individualizados** a partir do Mapeamento + referência curricular escolhida (2 ou 3 formulações para o professor escolher ou editar) | Elaboração | Ataca a parte mais difícil e demorada de escrever |
| IA2 | **Sugestão de estratégias** cruzando o objetivo com necessidades e apoios da Avaliação de Ingresso | Elaboração / revisão | Repertório para o professor |
| IA3 | **Registro por voz no modo aula**: transcreve e sugere R/RP/NR | Vigência (diário) | Tira o atrito do uso diário |
| IA4 | **Rascunho da síntese Ser/Fazer/Aprender/Pertencer** a partir dos registros do semestre | Fechamento | Elimina a tarefa mais temida do fim de semestre |
| IA5 | **Sinal de revisão** quando há NR repetido no mesmo objetivo (pode ser só regra, sem IA) | Vigência | Revisão no momento certo |
| IA6 | **Continuidade inteligente (HU-29)**: classifica os objetivos anteriores em alcançado / continuar / revisar pelo histórico R/RP/NR | Abertura do semestre seguinte | Menos retrabalho, sem copiar às cegas |
| IA7 | **Segunda leitura antes de Tornar Vigente**: aponta objetivo vago, estratégia genérica ou desalinhamento com a referência | Validação | Qualidade do documento, apoio ao Pedagogo(a) |
| IA8 | **Resumo para a família** em linguagem acessível | Família | Comunicação que de fato chega |

**Pré-requisito:** são dados sensíveis de crianças e adolescentes com deficiência. Antes de qualquer item de IA, é preciso decidir sobre LGPD (base legal, consentimento, fornecedor, local de processamento, retenção) e se a escola pode desligar a IA.

---

## 7. Perguntas para o P.O

Organizadas por impacto: bloqueiam modelagem → bloqueiam interface → podem esperar.

### 7.1 Bloqueiam a modelagem de dados

1. **Composição da turma por função:** uma turma pode ter mais de um Regente 1 (ou Regente 2, Arte, Educação Física)? Uma turma sem Regente 1 é válida, ou deve virar pendência? *(L1)*
2. **Pedagogo(a) do PAI:** é por turma, por escola ou por estudante? Quem define? *(L2)*
3. **Semestre:** as datas dos semestres vêm do calendário da escola, da SEED ou são fixas? A escola cadastra? *(L3)*
4. **Etapa/seriação no PAI:** mostra as etapas da turma (seleção múltipla) ou precisamos de etapa individual do estudante? *(L4)*
5. **Catálogo curricular:** qual é a fonte oficial das habilidades do EF e dos objetivos da EJA (BNCC, Referencial do Paraná, CREP)? Quem mantém e como versiona? *(L5)*
6. **Perfis multiprofissionais:** quais funções existem nas escolas piloto? Cada profissional é usuário do sistema? *(L7)*
7. **Nível do estudante:** quais são as nomenclaturas SEED oficiais? Lista fechada ou texto? *(HU-07, RN-HU07-02/03)*
8. **R / RP / NR:** qual é o significado oficial para a legenda da interface? Podemos exibir a expansão? *(RN-HU11-02)*

### 7.2 Bloqueiam fluxo e interface

9. **Transferência ou desligamento com PAI Vigente:** criamos o status "Interrompido"? Quem dispara? *(Borda 1)*
10. **Troca de turma no semestre:** o PAI segue o estudante para a nova turma? Os objetivos dos professores antigos são encerrados ou transferidos? *(Bordas 2 e 3)*
11. **"Propor revisão" pelo professor:** é uma solicitação ao Pedagogo(a) (que vira pendência) ou o professor abre a revisão direto? *(Borda 4)*
12. **Navegação:** o PAI é item próprio na sidebar, fica dentro de "Planejamentos", ou é aba do estudante? (Sugestão: as três entradas levam ao mesmo documento.)
13. **Registro processual durante "Em revisão":** continua liberado? (Sugestão: sim.) *(Borda 5)*
14. **Família ausente:** registrar "tentativa de contato" satisfaz o requisito para Tornar Vigente? *(Borda 6)*
15. **Frequência mínima de registro processual** para encerrar (HU-23): existe? Por objetivo, por mês?
16. **Fim do semestre com PAI ainda em elaboração:** o que acontece? *(Borda 8)*
17. **Cancelar revisão sem alterações:** é permitido? *(Borda 7)*

### 7.3 Podem esperar, mas vale levantar já

18. **Modelo SEED do PDF:** precisamos do arquivo/formulário oficial como especificação. Há versão preliminar permitida antes do encerramento? *(HU-26)*
19. **Abertura em lote** por turma no início do semestre: faz sentido para o piloto? *(5.3)*
20. **Modo aula** para registro processual: validar com professores de Arte/EF do piloto. *(5.2)*
21. **Devolutiva para a família:** existe prática hoje (reunião, impresso)? *(5.6)*
22. **IA:** a escola piloto e a mantenedora aceitam sugestões geradas por IA no PAI? Com quais condições (consentimento, opção de desligar)? *(Seção 6)*
23. **Auditoria de acesso:** a HU-02 diz "registrar acesso apenas se política institucional exigir". Exige?

---

## 8. Próximos passos sugeridos

1. Levar as perguntas 1 a 8 ao P.O, porque travam a modelagem.
2. Pedir o modelo SEED do PAI.
3. Plano técnico de **RLS por autoria** (L6) antes de qualquer tela, porque define o banco inteiro do módulo.
4. Validar o **blueprint do semestre** com o P.O e, se possível, com um Pedagogo(a) e um professor do piloto.
5. Protótipo 1: **o semestre do Pedagogo(a)** (abertura em lote, documento com progresso, Tornar Vigente com pendências).
6. Protótipo 2: **o modo aula** do professor.
