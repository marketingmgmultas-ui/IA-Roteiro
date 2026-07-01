import { Bot, BrainCircuit, FileUp, LayoutTemplate, MessageSquare, Settings } from "lucide-react";

export const APP_NAME = "MG Multas IA Roteiro";

export const NAV_ITEMS = [
  {
    title: "Chat",
    href: "/chat",
    icon: MessageSquare
  },
  {
    title: "Cérebro da IA",
    href: "/brain",
    icon: BrainCircuit
  },
  {
    title: "Modelos",
    href: "/templates",
    icon: LayoutTemplate
  },
  {
    title: "Importações",
    href: "/imports",
    icon: FileUp
  },
  {
    title: "Configurações",
    href: "/settings",
    icon: Settings
  }
] as const;

export const EMPTY_STATE_ICON = Bot;
