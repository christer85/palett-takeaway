import { Fragment } from "react";

/**
 * Enkel tekstformatering for håndbøker, uten HTML (trygt):
 * «# Overskrift», «## Underoverskrift», «- punkt», «1. punkt», **fet** og tomme linjer mellom avsnitt.
 */
export function SimpleText({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(<p key={blocks.length} className="my-3 leading-relaxed">{inline(para.join(" "))}</p>);
    para = [];
  };
  const flushList = () => {
    if (list) {
      const Tag = list.ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={blocks.length} className={list.ordered ? "my-3 list-decimal space-y-1 pl-6" : "my-3 list-disc space-y-1 pl-6"}>
          {list.items.map((i, n) => <li key={n}>{inline(i)}</li>)}
        </Tag>,
      );
    }
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      flushPara(); flushList();
      const lvl = m[1].length;
      blocks.push(lvl === 1
        ? <h2 key={blocks.length} className="mt-6 mb-2 text-lg font-semibold">{inline(m[2])}</h2>
        : <h3 key={blocks.length} className="mt-5 mb-1.5 text-base font-semibold">{inline(m[2])}</h3>);
      continue;
    }
    if ((m = line.match(/^\s*[-*•]\s+(.*)$/)) || (m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      flushPara();
      const ordered = /^\s*\d/.test(line);
      if (!list || list.ordered !== ordered) { flushList(); list = { ordered, items: [] }; }
      list.items.push(m[1]);
      continue;
    }
    flushList();
    para.push(line.trim());
  }
  flushPara();
  flushList();
  return <div className="text-[15px] text-ink">{blocks}</div>;
}

function inline(s: string) {
  return s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
  );
}
