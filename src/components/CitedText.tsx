import { parseCitationTokens } from '../utils/briefParser';

interface CitedTextProps {
  text: string;
  activeCitation: number | null;
  maxSources: number;
  onCitationClick: (index: number) => void;
}

export function CitedText({
  text,
  activeCitation,
  maxSources,
  onCitationClick,
}: CitedTextProps) {
  const rawTokens = parseCitationTokens(text);

  // Pull trailing spaces away before citation markers and keep punctuation tight
  const tokens = rawTokens.map((token, idx) => {
    if (token.type === 'text') {
      const next = rawTokens[idx + 1];
      if (next?.type === 'citation') {
        return { ...token, value: token.value.replace(/\s+$/, '') };
      }
    }
    return token;
  });

  return (
    <>
      {tokens.map((token, idx) => {
        if (token.type === 'text') {
          return <span key={idx}>{token.value}</span>;
        }
        if (token.type === 'bold') {
          return (
            <strong key={idx} className="font-semibold text-[#111318]">
              {token.value}
            </strong>
          );
        }
        if (token.index > maxSources && maxSources > 0) {
          return null;
        }
        const isActive = activeCitation === token.index;
        return (
          <sup key={idx} className="inline-block leading-none align-baseline relative -top-[0.35em] ml-[2px]">
            <button
              type="button"
              onClick={() => onCitationClick(token.index)}
              aria-label={`View source ${token.index}`}
              className={`font-mono-tabular text-[10px] font-medium leading-none px-[3px] py-[1px] rounded-[2px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1E3A8A] ${
                isActive
                  ? 'bg-[#EEF2FF] text-[#1E3A8A] underline underline-offset-2'
                  : 'text-[#1E3A8A] hover:bg-[#EEF2FF]'
              }`}
            >
              [{token.index}]
            </button>
          </sup>
        );
      })}
    </>
  );
}
