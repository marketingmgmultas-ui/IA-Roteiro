import { FileArchive, UploadCloud } from "lucide-react";
import { uploadChatImport } from "@/app/actions/imports";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function UploadCard() {
  return (
    <Card className="border-neutral-800 bg-neutral-950/80">
      <CardHeader>
        <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-900">
          <FileArchive className="h-6 w-6 text-primary" />
        </div>
        <CardTitle>Importar histórico</CardTitle>
        <CardDescription>Envie o conversations.json exportado do ChatGPT ou um arquivo .zip para registrar o processamento.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={uploadChatImport} className="space-y-4">
          <Input type="file" name="file" accept=".json,.zip,application/json,application/zip" required />
          <Button type="submit" className="w-full">
            <UploadCloud className="mr-2 h-4 w-4" /> Enviar arquivo
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
