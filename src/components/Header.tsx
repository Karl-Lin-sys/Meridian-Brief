interface HeaderProps {
  activeView: 'generator' | 'brief' | 'archive';
  hasActiveBrief: boolean;
  archiveCount: number;
  onNavigate: (view: 'generator' | 'brief' | 'archive', sectionId?: string) => void;
}

export function Header({
  activeView,
  hasActiveBrief,
  archiveCount,
  onNavigate,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#FAFAFA]/95 backdrop-blur-sm border-b border-[#E4E6EB]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 h-14 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate('generator')}
          className="font-display text-xl font-medium tracking-tight text-[#111318] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-sm"
        >
          Meridian
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5B616E]"
        >
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeView === 'generator'
                ? 'text-[#111318] border-[#1E3A8A]'
                : 'border-transparent hover:text-[#111318]'
            }`}
          >
            Workspace
          </button>
          <button
            type="button"
            onClick={() => onNavigate(hasActiveBrief ? 'brief' : 'generator', 'section-summary')}
            disabled={!hasActiveBrief}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeView === 'brief'
                ? 'text-[#111318] border-[#1E3A8A]'
                : hasActiveBrief
                  ? 'border-transparent hover:text-[#111318]'
                  : 'border-transparent text-[#9CA3AF] cursor-not-allowed'
            }`}
          >
            Brief
          </button>
          <button
            type="button"
            onClick={() => onNavigate(hasActiveBrief ? 'brief' : 'generator', 'section-comparison')}
            disabled={!hasActiveBrief}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 border-transparent ${
              hasActiveBrief ? 'hover:text-[#111318]' : 'text-[#9CA3AF] cursor-not-allowed'
            }`}
          >
            Comparison
          </button>
          <button
            type="button"
            onClick={() => onNavigate('archive')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeView === 'archive'
                ? 'text-[#111318] border-[#1E3A8A]'
                : 'border-transparent hover:text-[#111318]'
            }`}
          >
            Archive ({archiveCount})
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('archive')}
            className="md:hidden text-sm font-medium text-[#3F4450] hover:text-[#111318] whitespace-nowrap shrink-0 px-2 py-1.5"
          >
            Archive
          </button>
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172E6E] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2"
          >
            New Brief
          </button>
        </div>
      </div>
    </header>
  );
}
