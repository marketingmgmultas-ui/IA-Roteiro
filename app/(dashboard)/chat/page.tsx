import { ChatArea } from "@/components/chat-area";
import { getDefaultProject } from "@/lib/project";
import { prisma } from "@/lib/prisma";

type ChatPageProps = {
  searchParams?: Promise<{ session?: string }>;
};

export default async function ChatPage({ searchParams }: ChatPageProps) {
  const project = await getDefaultProject();
  const params = await searchParams;
  const activeSessionId = params?.session;

  const [templates, sessions] = await Promise.all([
    prisma.scriptTemplate.findMany({
      where: {
        projectId: project.id,
        name: { not: "Roteiro por vídeo" }
      },
      orderBy: { createdAt: "asc" }
    }),
    prisma.chatSession.findMany({
      where: { projectId: project.id },
      include: {
        template: true,
        messages: {
          include: {
            attachments: {
              orderBy: { createdAt: "asc" }
            }
          },
          orderBy: { createdAt: "asc" },
          take: 50
        }
      },
      orderBy: { updatedAt: "desc" },
      take: 20
    })
  ]);

  const safeTemplates = JSON.parse(JSON.stringify(templates));
  const safeSessions = JSON.parse(JSON.stringify(sessions));

  return (
    <ChatArea
      templates={safeTemplates}
      sessions={safeSessions}
      initialSessionId={activeSessionId}
    />
  );
}
