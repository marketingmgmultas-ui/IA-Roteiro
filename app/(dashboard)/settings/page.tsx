import { Database, KeyRound, Settings2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDefaultProject } from "@/lib/project";
import { prisma } from "@/lib/prisma";

export default async function SettingsPage() {
  const project = await getDefaultProject();

  const [rulesCount, templatesCount, importsCount, sessionsCount, learningsCount] = await Promise.all([
    prisma.styleRule.count({ where: { projectId: project.id } }),
    prisma.scriptTemplate.count({ where: { projectId: project.id } }),
    prisma.chatImport.count({ where: { projectId: project.id } }),
    prisma.chatSession.count({ where: { projectId: project.id } }),
    prisma.importedMessage.count({
      where: {
        projectId: project.id,
        role: { startsWith: "auto_learning:" },
      },
    }),
  ]);

  return (
    <div className="min-h-screen p-4 lg:p-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <header>
          <h1 className="text-2xl font-semibold">Configurações</h1>
          <p className="mt-2 text-sm text-muted-foreground">Resumo do projeto, banco de dados e chave da OpenAI.</p>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <Card className="border-neutral-800 bg-neutral-950/80">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-900">
                <Settings2 className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>{project.name}</CardTitle>
              <CardDescription>{project.description}</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
              <div className="rounded-xl bg-neutral-900/70 p-3"><strong>{rulesCount}</strong><span className="block text-muted-foreground">Regras</span></div>
              <div className="rounded-xl bg-neutral-900/70 p-3"><strong>{templatesCount}</strong><span className="block text-muted-foreground">Modelos</span></div>
              <div className="rounded-xl bg-neutral-900/70 p-3"><strong>{importsCount}</strong><span className="block text-muted-foreground">Importações</span></div>
              <div className="rounded-xl bg-neutral-900/70 p-3"><strong>{sessionsCount}</strong><span className="block text-muted-foreground">Conversas</span></div>
              <div className="rounded-xl bg-neutral-900/70 p-3"><strong>{learningsCount}</strong><span className="block text-muted-foreground">Aprendizados</span></div>
            </CardContent>
          </Card>

          <Card className="border-neutral-800 bg-neutral-950/80">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-900">
                <KeyRound className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>OpenAI</CardTitle>
              <CardDescription>A IA usa OPENAI_API_KEY no servidor para responder chats, ler anexos e aprender com ajustes anteriores.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-neutral-800 bg-black/60 p-4 text-sm text-muted-foreground">
                <p>O token nunca deve usar NEXT_PUBLIC_. Ele precisa ficar somente no servidor, dentro do .env.</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-neutral-800 bg-neutral-950/80 md:col-span-2">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-900">
                <Database className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Banco de dados</CardTitle>
              <CardDescription>O projeto usa Prisma + PostgreSQL. O comando brain:reset limpa regras, exemplos, importações e aprendizados, mas preserva modelos e chats.</CardDescription>
            </CardHeader>
          </Card>
        </section>
      </div>
    </div>
  );
}
