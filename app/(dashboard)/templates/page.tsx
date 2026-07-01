import { createTemplate } from "@/app/actions/templates";
import { TemplateCard } from "@/components/template-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getDefaultProject } from "@/lib/project";
import { prisma } from "@/lib/prisma";

export default async function TemplatesPage() {
  const project = await getDefaultProject();
  const templates = await prisma.scriptTemplate.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "asc" }
  });

  return (
    <div className="min-h-screen p-4 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header>
          <h1 className="text-2xl font-semibold">Modelos</h1>
          <p className="mt-2 text-sm text-muted-foreground">Crie, edite e remova estruturas de roteiro usadas no chat.</p>
        </header>

        <Card className="border-neutral-800 bg-neutral-950/80">
          <CardHeader>
            <CardTitle>Novo modelo</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createTemplate} className="grid gap-4 lg:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="name">Nome</Label>
                <Input id="name" name="name" placeholder="React" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Descrição</Label>
                <Input id="description" name="description" placeholder="Roteiro de reação com comentário didático" />
              </div>
              <div className="grid gap-2 lg:col-span-2">
                <Label htmlFor="structure">Estrutura</Label>
                <Textarea id="structure" name="structure" placeholder={"1. Gancho\n2. Contexto\n3. Desenvolvimento\n4. Fechamento"} />
              </div>
              <div className="lg:col-span-2">
                <Button type="submit">Criar modelo</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <section className="grid gap-4 lg:grid-cols-2">
          {templates.length === 0 ? (
            <p className="rounded-xl border border-neutral-800 bg-neutral-950/80 p-4 text-sm text-muted-foreground lg:col-span-2">Nenhum modelo cadastrado ainda.</p>
          ) : (
            templates.map((template) => <TemplateCard key={template.id} template={template} />)
          )}
        </section>
      </div>
    </div>
  );
}
