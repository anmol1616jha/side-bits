import type { ReceivedGifts } from "@side-bits/santa-shared";
import { Avatar } from "./avatar";
import { GiftCard } from "./gift-card";

/** Someone's gifts once senders can be shown: one card per sender, Secret Santa first. */
export function ReceivedGiftsView({
  data,
  own = false,
  columns = 2,
}: {
  data: ReceivedGifts;
  /** The signed-in person's own gifts ("Your Secret Santa"), not someone else's. */
  own?: boolean;
  columns?: 1 | 2;
}) {
  if (data.groups.length === 0) {
    return <p className="santa-muted">No gifts arrived this year. Next year, the elves promise!</p>;
  }
  return (
    <div className={`grid items-start gap-x-6 gap-y-8 ${columns === 2 ? "grid-cols-2" : ""}`}>
      {data.groups.map((group, i) => {
        const isSanta = group.gifts.some((g) => g.kind === "main");
        return (
          <section
            key={group.sender.id || i}
            className="santa-rise"
            style={{ animationDelay: `${Math.min(i, 8) * 80}ms` }}
          >
            <div className="mb-4 flex items-center gap-3">
              <Avatar id={group.sender.avatarId} size={48} />
              <div>
                <p className="text-xs font-bold tracking-[0.18em] text-(--santa-gold) uppercase">
                  {isSanta ? (own ? "⭐ Your Secret Santa" : "⭐ Secret Santa") : "A gift from"}
                </p>
                <p className="santa-display text-2xl font-semibold">{group.sender.displayName}</p>
              </div>
            </div>
            <GiftCard
              items={group.gifts}
              kind={isSanta ? "main" : "additional"}
              from={group.sender.displayName}
              toName={data.recipient.displayName}
            />
          </section>
        );
      })}
    </div>
  );
}
