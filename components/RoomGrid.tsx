"use client";

import { useEffect, useMemo, useState } from "react";

type Room = {
  slug: string;
  name: string;
  topic: string;
  maxParticipants: number;
  micDisabled: boolean;
};

type LiveRoom = {
  count: number;
  names: string[];
};

export function RoomGrid({ rooms }: { rooms: Room[] }) {
  const [live, setLive] = useState<Record<string, LiveRoom>>({});
  const [liveError, setLiveError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      try {
        const response = await fetch("/api/rooms/counts", { cache: "no-store" });
        if (!response.ok) {
          throw new Error("Live counts unavailable");
        }
        const data = (await response.json()) as { rooms: Record<string, LiveRoom> };
        if (!cancelled) {
          setLive(data.rooms);
          setLiveError(false);
        }
      } catch {
        if (!cancelled) {
          setLiveError(true);
        }
      }
    }

    refresh();
    const interval = window.setInterval(refresh, 10_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  const sortedRooms = useMemo(
    () =>
      [...rooms].sort((a, b) => {
        const aCount = live[a.slug]?.count ?? 0;
        const bCount = live[b.slug]?.count ?? 0;
        return bCount - aCount;
      }),
    [rooms, live],
  );

  async function copyLink(slug: string) {
    await navigator.clipboard.writeText(`${window.location.origin}/room/${slug}`);
  }

  return (
    <div>
      {liveError ? (
        <p role="status" className="mb-4 text-sm text-zinc-500">
          Live counts are temporarily unavailable.
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {sortedRooms.map((room) => {
          const liveRoom = live[room.slug];
          const count = liveRoom?.count ?? 0;
          const names = liveRoom?.names ?? [];
          const full = count >= room.maxParticipants;

          return (
            <article key={room.slug} className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">{room.name}</h2>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{room.topic}</p>
                </div>
                {room.micDisabled ? (
                  <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs dark:bg-zinc-800">
                    Silent
                  </span>
                ) : null}
              </div>

              <p className="mt-5 text-sm font-medium">
                {count} / {room.maxParticipants}
              </p>
              <p className="mt-1 min-h-5 text-xs text-zinc-500">
                {names.length ? names.join(", ") : "No one is here yet"}
              </p>

              <div className="mt-5 flex gap-2">
                {full ? (
                  <button
                    type="button"
                    disabled
                    className="flex-1 rounded-lg bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-400 dark:bg-zinc-800"
                  >
                    Full
                  </button>
                ) : (
                  <a
                    href={`/room/${room.slug}`}
                    className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-indigo-700"
                  >
                    Join
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void copyLink(room.slug)}
                  className="rounded-lg border border-zinc-300 px-3 py-2.5 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
                  aria-label={`Copy link to ${room.name}`}
                >
                  Copy link
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
