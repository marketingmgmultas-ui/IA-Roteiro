import { NextResponse } from "next/server";
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun
} from "docx";

function cleanFilename(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "roteiro-mg-multas";
}

function buildParagraph(line: string) {
  const trimmed = line.trim();

  if (!trimmed) {
    return new Paragraph({ text: "", spacing: { after: 120 } });
  }

  const headingPatterns = [
    /^slide\s+\d+/i,
    /^cena\s+\d+/i,
    /^roteiro/i,
    /^texto na tela/i,
    /^legenda/i,
    /^observa/i,
    /^cta/i,
    /^fala/i,
    /^personagem/i
  ];

  const isHeading = headingPatterns.some((pattern) => pattern.test(trimmed));

  return new Paragraph({
    heading: isHeading ? HeadingLevel.HEADING_2 : undefined,
    spacing: { after: isHeading ? 180 : 120 },
    children: [
      new TextRun({
        text: trimmed,
        bold: isHeading,
        size: isHeading ? 28 : 24,
        font: "Arial"
      })
    ]
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { title?: string; content?: string };
    const title = body.title?.trim() || "Roteiro MG Multas";
    const content = body.content?.trim();

    if (!content) {
      return NextResponse.json({ ok: false, message: "Conteúdo vazio para exportar." }, { status: 400 });
    }

    const lines = content.split(/\r?\n/);

    const doc = new Document({
      creator: "MG Multas IA Roteiro",
      title,
      description: "Roteiro exportado pelo sistema MG Multas IA Roteiro.",
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: 1080,
                right: 1080,
                bottom: 1080,
                left: 1080
              }
            }
          },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 280 },
              children: [
                new TextRun({
                  text: title,
                  bold: true,
                  size: 36,
                  font: "Arial"
                })
              ]
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 360 },
              children: [
                new TextRun({
                  text: "MG Multas IA Roteiro",
                  italics: true,
                  size: 22,
                  font: "Arial"
                })
              ]
            }),
            ...lines.map(buildParagraph)
          ]
        }
      ]
    });

    const buffer = await Packer.toBuffer(doc);
    const filename = `${cleanFilename(title)}.docx`;

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename=\"${filename}\"`
      }
    });
  } catch {
    return NextResponse.json({ ok: false, message: "Não consegui exportar o DOCX." }, { status: 500 });
  }
}
