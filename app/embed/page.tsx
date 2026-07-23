import type { Metadata } from "next";
import Chat from "@/components/Chat";

export const metadata: Metadata = {
  title: "Ava — Betty LaBranche Real Estate",
  robots: { index: false, follow: false },
};

/**
 * Bare, chrome-free version of the chat, sized to fill its frame.
 * This is what widget.js loads inside the iframe on bettylabrancherealtor.com.
 */
export default function EmbedPage() {
  return <Chat variant="embed" />;
}
