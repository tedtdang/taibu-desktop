export function stripFactIds(text: string): string {
  return text
    .replace(/[ \t]*\[F\.(?:BZ|ZW)\.[^\]]*\]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .trim();
}
