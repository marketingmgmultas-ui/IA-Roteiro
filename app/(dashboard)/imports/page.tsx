import { UploadCard } from "@/components/upload-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getDefaultProject } from "@/lib/project";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";

const statusLabel = {
  PENDING: "Pendente",
  PROCESSING: "Processando",
  COMPLETED: "Concluído",
  ERROR: "Erro"
};

const statusVariant = {
  PENDING: "outline",
  PROCESSING: "secondary",
  COMPLETED: "default",
  ERROR: "destructive"
} as const;

export default async function ImportsPage() {
  const project = await getDefaultProject();
  const imports = await prisma.chatImport.findMany({
    where: { projectId: project.id },
    include: {
      _count: {
        select: { importedMessages: true }
      }
    },
    orderBy: { createdAt: "desc" }
  });

  return (
    <div className="min-h-screen p-4 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header>
          <h1 className="text-2xl font-semibold">Importações</h1>
          <p className="mt-2 text-sm text-muted-foreground">Importe conversas antigas para alimentar o banco de conhecimento de roteiros.</p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
          <UploadCard />

          <Card className="border-neutral-800 bg-neutral-950/80">
            <CardHeader>
              <CardTitle>Arquivos importados</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Arquivo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Mensagens</TableHead>
                    <TableHead>Data</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {imports.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-muted-foreground">
                        Nenhuma importação registrada ainda.
                      </TableCell>
                    </TableRow>
                  ) : (
                    imports.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.filename}</TableCell>
                        <TableCell>
                          <Badge variant={statusVariant[item.status]}>{statusLabel[item.status]}</Badge>
                        </TableCell>
                        <TableCell>{item._count.importedMessages}</TableCell>
                        <TableCell>{formatDate(item.createdAt)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
