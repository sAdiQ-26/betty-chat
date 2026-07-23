import Chat from "@/components/Chat";

const HIGHLIGHTS = [
  "Straight answers on Exeter, Portsmouth, Rye, Hampton and the towns around them",
  "A free, no-obligation valuation if you're thinking about selling",
  "New-listing alerts matched to what you're actually looking for",
  "Book a showing or a call with Betty's team, right here in the chat",
];

function Check() {
  return (
    <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
      <path
        d="M4 10.5 8 14.5 16 5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="page">
      <div className="hero">
        <p className="hero__eyebrow">Betty LaBranche Real Estate &middot; Exeter, NH</p>

        <h1>
          Nearly fifty years on the Seacoast.
          <br />
          <em>Now answering at 2 a.m.</em>
        </h1>

        <p className="hero__lede">
          Meet Ava — the assistant for Betty LaBranche Real Estate. Ask her anything about buying,
          selling, or renting from Exeter to the coast, and she&apos;ll get you to the right person
          on the team.
        </p>

        <ul className="hero__list">
          {HIGHLIGHTS.map((item) => (
            <li key={item}>
              <Check />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <hr className="hero__rule" />

        <p className="hero__meta">
          <strong>Betty LaBranche Real Estate, Inc.</strong> &middot; Independent and locally owned
          since 1979. 115 Water Street, Exeter, NH 03833 &middot;{" "}
          <a href="tel:+16037723301">(603) 772-3301</a> &middot;{" "}
          <a href="mailto:bettyl@bettylabrancherealtor.com">bettyl@bettylabrancherealtor.com</a>
        </p>
      </div>

      <Chat />
    </main>
  );
}
