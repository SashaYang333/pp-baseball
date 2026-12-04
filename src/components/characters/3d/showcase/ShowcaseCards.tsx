import type { ShowcaseSlot } from "./showcaseSlots";

interface ShowcaseCardsProps {
  slots: ShowcaseSlot[];
  focusedId: string;
  onSelect: (id: string) => void;
}

export function ShowcaseCards({
  slots,
  focusedId,
  onSelect,
}: ShowcaseCardsProps) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
      {slots.map((slot) => {
        const isFocused = focusedId === slot.id;
        return (
          <button
            key={slot.id}
            type="button"
            onClick={() => onSelect(isFocused ? "all" : slot.id)}
            className={`rounded-2xl border p-2.5 text-left transition ${
              isFocused
                ? "border-[#1D3557] bg-[#1D3557] text-white shadow-sm"
                : "border-slate-200 bg-white text-[#1D3557] hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <div className="mb-1 flex items-center justify-between">
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                style={{ backgroundColor: slot.badgeColor }}
              >
                {slot.badge}
              </span>
              {isFocused && <span className="text-[10px] text-amber-300">特写</span>}
            </div>
            <div className="text-xs font-extrabold sm:text-sm">
              {slot.title.split(" ")[0]}
            </div>
            <p
              className={`mt-1 line-clamp-2 text-[10px] leading-relaxed ${
                isFocused ? "text-slate-200" : "text-slate-500"
              }`}
            >
              {slot.desc}
            </p>
          </button>
        );
      })}
    </div>
  );
}
