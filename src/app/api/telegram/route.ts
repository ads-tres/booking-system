import { z } from "zod";
import { strings } from "@/lib/strings";
import { createPublicClient } from "@/lib/supabase/public";
import { isFromTelegram, readStart, sealChat, telegramReady } from "@/lib/telegram";

const t = strings.alerts;

const updateSchema = z.object({
  message: z.object({
    text: z.string(),
    chat: z.object({ id: z.number().int(), type: z.string() }),
  }),
});

// Telegram calls this when someone writes to the bot. The only thing it does is connect
// an owner who came from Settings.
export async function POST(request: Request) {
  if (!telegramReady()) return new Response(null, { status: 404 });
  if (!isFromTelegram(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return new Response(null, { status: 401 });
  }

  const update = updateSchema.safeParse(await request.json().catch(() => null));
  // Not a text message, or written in a group: alerts hold customers' phone numbers, so
  // they only go to one person. Answering 200 stops Telegram from sending it again.
  if (!update.success || update.data.message.chat.type !== "private") return new Response(null);

  const { chat, text } = update.data.message;
  // The answer to this request is also the bot's reply.
  return Response.json({ method: "sendMessage", chat_id: chat.id, text: await replyTo(text, chat.id) });
}

async function replyTo(text: string, chatId: number): Promise<string> {
  const start = readStart(text);
  if (!start) return t.howToConnect;

  const { data: businessName, error } = await createPublicClient().rpc("link_telegram", {
    p_business_id: start.businessId,
    p_token: start.token,
    p_chat: sealChat(chatId, start.businessId),
  });
  if (error) {
    console.error(`Connecting Telegram: ${error.message}`);
    return t.tryAgain;
  }
  return businessName ? t.connected(businessName as string) : t.linkExpired;
}
