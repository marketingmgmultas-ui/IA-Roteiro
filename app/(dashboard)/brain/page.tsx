import { createApprovedExample } from "@/app/actions/examples";
import { createStyleRule } from "@/app/actions/style-rules";
import { StyleRuleCard } from "@/components/style-rule-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getDefaultProject } from "@/lib/project";
import { prisma } from "@/lib/prisma";

export default async function BrainPage() {
  const project = await getDefaultProject();

  const [rules, approvedExamples, autoLearnings] = await Promise.all([
    prisma.styleRule.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: "desc" }
    }),
    prisma.importedMessage.findMany({
      where: {
        projectId: project.id,
        role: {
          startsWith: "approved_example:"
        }
      },
      orderBy: { createdAt: "desc" },
      take: 20
    }),
    prisma.importedMessage.findMany({
      where: {
        projectId: project.id,
        role: {
          startsWith: "auto_learning:"
        }
      },
      orderBy: { createdAt: "desc" },
      take: 20
    })
  ]);

  return (
    <div className="min-h-screen p-4 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header>
          <h1 className="text-2xl font-semibold">Cérebro da IA</h1>
          <p className="mt-2 text-sm text-muted-foreground">Cadastre um cérebro novo. As correções feitas no chat também viram aprendizados automáticos.</p>
        </header>

        <section className="grid gap-6 lg:grid-cols-2">
          <Card className="border-neutral-800 bg-neutral-950/80">
            <CardHeader>
              <CardTitle>Regras de estilo</CardTitle>
            </CardHeader>
            <CardContent>
              <form action={createStyleRule} className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="style-title">Título</Label>
                  <Input id="style-title" name="title" placeholder="Tom de voz" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="style-content">Conteúdo</Label>
                  <Textarea id="style-content" name="content" placeholder="Falar de forma simples, direta e didática." />
                </div>
                <Button type="submit">Adicionar regra</Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-neutral-800 bg-neutral-950/80">
            <CardHeader>
              <CardTitle>Exemplos aprovados</CardTitle>
            </CardHeader>
            <CardContent>
              <form action={createApprovedExample} className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="example-title">Título</Label>
                  <Input id="example-title" name="title" placeholder="Roteiro que performou bem" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="example-content">Conteúdo</Label>
                  <Textarea id="example-content" name="content" placeholder="Cole aqui um roteiro aprovado pelo seu chefe." />
                </div>
                <Button type="submit">Adicionar exemplo</Button>
              </form>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="text-lg font-medium">Regras cadastradas</h2>
            {rules.length === 0 ? (
              <p className="rounded-xl border border-neutral-800 bg-neutral-950/80 p-4 text-sm text-muted-foreground">Nenhuma regra cadastrada ainda.</p>
            ) : (
              rules.map((rule) => <StyleRuleCard key={rule.id} rule={rule} />)
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-medium">Exemplos cadastrados</h2>
            {approvedExamples.length === 0 ? (
              <p className="rounded-xl border border-neutral-800 bg-neutral-950/80 p-4 text-sm text-muted-foreground">Nenhum exemplo aprovado cadastrado ainda.</p>
            ) : (
              approvedExamples.map((example) => (
                <Card key={example.id} className="border-neutral-800 bg-neutral-950/80">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{example.role.replace("approved_example:", "")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{example.content}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </section>
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Aprendizado automático dos chats</h2>
          {autoLearnings.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-950/80 p-4 text-sm text-muted-foreground">Nenhuma correção aprendida ainda. Quando seu chefe pedir ajuste no chat, a IA salva um resumo para usar nas próximas respostas.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {autoLearnings.map((learning) => (
                <Card key={learning.id} className="border-neutral-800 bg-neutral-950/80">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{learning.role.replace("auto_learning:", "")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{learning.content}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
