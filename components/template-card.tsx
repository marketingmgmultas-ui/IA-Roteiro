import type { ScriptTemplate } from "@prisma/client";
import { Trash2 } from "lucide-react";
import { deleteTemplate, updateTemplate } from "@/app/actions/templates";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function TemplateCard({ template }: { template: ScriptTemplate }) {
  return (
    <Card className="border-neutral-800 bg-neutral-950/80">
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="text-base">{template.name}</CardTitle>
          <p className="mt-2 text-sm text-muted-foreground">{template.description}</p>
        </div>
        <form action={deleteTemplate.bind(null, template.id)}>
          <Button type="submit" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive">
            <Trash2 className="h-4 w-4" />
          </Button>
        </form>
      </CardHeader>
      <CardContent>
        <form action={updateTemplate} className="space-y-4">
          <input type="hidden" name="id" value={template.id} />
          <div className="grid gap-2">
            <Label htmlFor={`name-${template.id}`}>Nome</Label>
            <Input id={`name-${template.id}`} name="name" defaultValue={template.name} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`description-${template.id}`}>Descrição</Label>
            <Input id={`description-${template.id}`} name="description" defaultValue={template.description ?? ""} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`structure-${template.id}`}>Estrutura</Label>
            <Textarea id={`structure-${template.id}`} name="structure" defaultValue={template.structure} />
          </div>
          <Button type="submit" variant="secondary" className="w-full">
            Salvar alterações
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
