"use client";

import {
  FormEvent,
  Fragment,
  KeyboardEvent,
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

type Role = "user" | "assistant";

type Message = {
  id: string;
  role: Role;
  text: string;
  ts: number;
  isError?: boolean;
};

const STORAGE_KEY = "betty.chat.v1";
const AGENT_NAME = "Ava";
const OFFICE_PHONE = "(603) 772-3301";

const GREETING =
  `Hi there, I'm ${AGENT_NAME} — Betty LaBranche's assistant here on the Seacoast. ` +
  `Whether you're buying, selling, or just getting a feel for the area, I'm happy to help.\n\n` +
  `What brings you by today?`;

const SUGGESTIONS = [
  "I'm looking to buy on the Seacoast",
  "What's my home worth?",
  "Tell me about Exeter vs. Portsmouth",
  "Can I book a time with Betty?",
];

function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * The agent is instructed to reply in plain text, so we preserve its line breaks
 * and turn links / emails / phone numbers into something tappable on mobile.
 */
const LINK_PATTERN =
  /(https?:\/\/[^\s<>()]+|[\w.+-]+@[\w-]+\.[\w.-]+\w|\(\d{3}\)\s?\d{3}[-.\s]?\d{4}|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b)/g;

function renderRichText(text: string): ReactNode {
  return text.split("\n").map((line, lineIndex, lines) => (
    <Fragment key={lineIndex}>
      {line.split(LINK_PATTERN).map((chunk, chunkIndex) => {
        if (!chunk) return null;
        const key = `${lineIndex}-${chunkIndex}`;

        if (/^https?:\/\//.test(chunk)) {
          return (
            <a key={key} href={chunk} target="_blank" rel="noopener noreferrer">
              {chunk}
            </a>
          );
        }
        if (/^[\w.+-]+@[\w-]+\.[\w.-]+\w$/.test(chunk)) {
          return (
            <a key={key} href={`mailto:${chunk}`}>
              {chunk}
            </a>
          );
        }
        if (/\d{3}[-.\s)]/.test(chunk) && chunk.replace(/\D/g, "").length === 10) {
          return (
            <a key={key} href={`tel:+1${chunk.replace(/\D/g, "")}`}>
              {chunk}
            </a>
          );
        }
        return <Fragment key={key}>{chunk}</Fragment>;
      })}
      {lineIndex < lines.length - 1 ? <br /> : null}
    </Fragment>
  ));
}

export default function Chat({ variant = "page" }: { variant?: "page" | "embed" }) {
  const [hydrated, setHydrated] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [lastUserText, setLastUserText] = useState("");

  const logRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Restore an in-progress conversation so a refresh (or a page change on the
  // host site) doesn't lose context. The n8n memory buffer is keyed on the same
  // sessionId, so the agent stays in sync with what's on screen.
  useEffect(() => {
    let restoredSession = "";
    let restoredMessages: Message[] = [];

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { sessionId?: string; messages?: Message[] };
        if (typeof saved.sessionId === "string") restoredSession = saved.sessionId;
        if (Array.isArray(saved.messages)) restoredMessages = saved.messages;
      }
    } catch {
      /* corrupt or unavailable storage — start fresh */
    }

    setSessionId(restoredSession || newId());
    setMessages(
      restoredMessages.length
        ? restoredMessages
        : [{ id: newId(), role: "assistant", text: GREETING, ts: Date.now() }]
    );
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || !sessionId) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ sessionId, messages }));
    } catch {
      /* storage full or blocked — conversation still works in memory */
    }
  }, [hydrated, sessionId, messages]);

  useLayoutEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, sending]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || sending || !sessionId) return;

      setLastUserText(trimmed);
      setInput("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      setMessages((prev) => [
        ...prev.filter((m) => !m.isError),
        { id: newId(), role: "user", text: trimmed, ts: Date.now() },
      ]);
      setSending(true);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            sessionId,
            pageUrl: hostPageUrl(),
          }),
        });

        const data = (await res.json().catch(() => null)) as { reply?: string } | null;

        if (!res.ok || !data?.reply) {
          throw new Error(`chat failed (${res.status})`);
        }

        setMessages((prev) => [
          ...prev,
          { id: newId(), role: "assistant", text: data.reply as string, ts: Date.now() },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            role: "assistant",
            isError: true,
            ts: Date.now(),
            text:
              `Sorry — I couldn't get that through just now. Try again in a moment, ` +
              `or reach the office directly at ${OFFICE_PHONE}.`,
          },
        ]);
      } finally {
        setSending(false);
        textareaRef.current?.focus();
      }
    },
    [sending, sessionId]
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  }

  function onInput(e: FormEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget;
    setInput(el.value);
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }

  function retry() {
    setMessages((prev) => prev.filter((m) => !m.isError));
    if (lastUserText) void send(lastUserText);
  }

  function startOver() {
    // A brand new sessionId also resets the agent's memory window on the n8n side.
    setSessionId(newId());
    setMessages([{ id: newId(), role: "assistant", text: GREETING, ts: Date.now() }]);
    setInput("");
    textareaRef.current?.focus();
  }

  const showSuggestions =
    hydrated && !sending && messages.length === 1 && messages[0].role === "assistant";
  const hasError = messages.some((m) => m.isError);

  return (
    <section className="chat" data-variant={variant} aria-label={`Chat with ${AGENT_NAME}`}>
      <header className="chat__header">
        <span className="chat__avatar" aria-hidden="true">
          {AGENT_NAME.charAt(0)}
        </span>
        <span className="chat__identity">
          <span className="chat__name">{AGENT_NAME}</span>
          <span className="chat__status">
            <span className="chat__pulse" aria-hidden="true" />
            Betty LaBranche Real Estate &middot; here 24/7
          </span>
        </span>
        {messages.length > 1 && (
          <button type="button" className="chat__reset" onClick={startOver}>
            New chat
          </button>
        )}
      </header>

      <div className="chat__log" ref={logRef} role="log" aria-live="polite" aria-busy={sending}>
        {messages.map((m) => (
          <article
            key={m.id}
            className="msg"
            data-role={m.role}
            data-error={m.isError ? "true" : undefined}
          >
            {m.role === "assistant" && (
              <span className="msg__avatar" aria-hidden="true">
                {AGENT_NAME.charAt(0)}
              </span>
            )}
            <div className="msg__body">
              <div className="msg__bubble">{renderRichText(m.text)}</div>
              <time className="msg__time" dateTime={new Date(m.ts).toISOString()}>
                {formatTime(m.ts)}
              </time>
            </div>
          </article>
        ))}

        {hasError && (
          <div className="chat__retry">
            <button type="button" onClick={retry}>
              Try again
            </button>
          </div>
        )}

        {sending && (
          <article className="msg" data-role="assistant">
            <span className="msg__avatar" aria-hidden="true">
              {AGENT_NAME.charAt(0)}
            </span>
            <div className="msg__body">
              <div className="msg__bubble msg__bubble--typing" aria-label={`${AGENT_NAME} is typing`}>
                <span />
                <span />
                <span />
              </div>
            </div>
          </article>
        )}
      </div>

      {showSuggestions && (
        <div className="chat__chips">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => void send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <form className="chat__composer" onSubmit={onSubmit}>
        <textarea
          ref={textareaRef}
          value={input}
          onInput={onInput}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder="Ask about listings, neighborhoods, or book a time…"
          aria-label="Your message"
          disabled={!hydrated}
          maxLength={2000}
        />
        <button
          type="submit"
          className="chat__send"
          disabled={!input.trim() || sending || !hydrated}
          aria-label="Send message"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M3.4 20.4 21 12 3.4 3.6 3.4 10.2 15.6 12 3.4 13.8Z"
              fill="currentColor"
            />
          </svg>
        </button>
      </form>

      <p className="chat__footnote">
        Prefer to talk? Call <a href={`tel:+16037723301`}>{OFFICE_PHONE}</a> &middot; 115 Water St,
        Exeter, NH
      </p>
    </section>
  );
}

/**
 * When embedded in an iframe we can't read the parent URL directly, so widget.js
 * passes it through as ?page= — that value is what gets logged to the CRM as the
 * page the visitor was browsing.
 */
function hostPageUrl(): string {
  try {
    const fromQuery = new URLSearchParams(window.location.search).get("page");
    if (fromQuery) return fromQuery;
    return window.location.href;
  } catch {
    return "https://www.bettylabrancherealtor.com/";
  }
}
