import type { StyleRule } from "@prisma/client";
import { Trash2 } from "lucide-react";
import { deleteStyleRule } from "@/app/actions/style-rules";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function StyleRuleCard({ rule }: { rule: StyleRule }) {
  return (
    <Card className="border-neutral-800 bg-neutral-950/80">
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0 pb-3">
        <CardTitle className="text-base">{rule.title}</CardTitle>
        <form action={deleteStyleRule.bind(null, rule.id)}>
          <Button type="submit" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive">
            <Trash2 className="h-4 w-4" />
          </Button>
        </form>
      </CardHeader>
      <CardContent>
        <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{rule.content}</p>
      </CardContent>
    </Card>
  );
}
