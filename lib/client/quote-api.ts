import { IS_DESKTOP } from "@/lib/client/desktop";
import type { Quote, ThemeFilter } from "@/types/quote";

type QuotesResponse = {
  quotes: Quote[];
};

export async function fetchQuotesByTheme(theme: ThemeFilter): Promise<QuotesResponse> {
  if (IS_DESKTOP) {
    const { QUOTES } = await import("@/data/quotes");
    return { quotes: QUOTES.filter((quote) => quote.active && (theme === "all" || quote.theme === theme)) };
  }

  const response = await fetch(`/api/quotes/by-theme?theme=${theme}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Nao foi possivel carregar frases");
  }

  return response.json() as Promise<QuotesResponse>;
}
