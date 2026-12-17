import "server-only";
import { InstagramClient } from "./client";
import type { RawComment } from "./types";
import { normalizeComments } from "@/lib/giveaway/normalize";
const FIELDS = "id,username,text,timestamp";
type CommentWithReplies = RawComment & {
  replies?: { data?: RawComment[]; paging?: { next?: string } };
};
export async function getComments(client: InstagramClient, mediaId: string) {
  const comments: RawComment[] = [];
  // Respostas também participam. Vêm junto com cada comentário na mesma
  // chamada; só quem tem mais de 50 respostas pagina separadamente.
  const withMoreReplies: string[] = [];
  for await (const page of client.pages<CommentWithReplies>(
    `${mediaId}/comments`,
    `${FIELDS},replies.limit(50){${FIELDS}}`,
  )) {
    for (const { replies, ...comment } of page) {
      comments.push(comment);
      if (replies?.paging?.next) withMoreReplies.push(comment.id);
      else comments.push(...(replies?.data ?? []));
    }
  }
  for (const id of withMoreReplies) {
    for await (const replies of client.pages<RawComment>(
      `${id}/replies`,
      FIELDS,
    ))
      comments.push(...replies);
  }
  return normalizeComments(comments);
}
