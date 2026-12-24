import { useState } from "react";
import type { RoomStatus } from "./useRoom";

interface Props {
  code: string | null;
  status: RoomStatus;
  people: number;
  onStart: () => void;
  onLeave: () => void;
}

export function RoomBar({ code, status, people, onStart, onLeave }: Props) {
  const [copied, setCopied] = useState(false);

  if (!code) {
    return (
      <div className="room">
        <p>Choosing with friends or family? Open a live room and everyone sees the same cars and votes.</p>
        <button onClick={onStart}>Start a live room</button>
      </div>
    );
  }
  const link = `${location.origin}${location.pathname}?room=${code}`;
  const ended = status === "ended" || status === "full";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* The link is on screen, so it can still be copied by hand */ }
  }

  return (
    <div className="room active">
      <p role="status">
        {status === "ended" && "This room has ended. Start a new one to compare together."}
        {status === "full" && "This room is full."}
        {status === "connecting" && "Connecting to the room…"}
        {status === "live" && (people === 1 ? "Live room: only you so far. Share the link." : `Live room: ${people} people here now.`)}
      </p>
      {!ended && <input readOnly aria-label="Room link" value={link} onFocus={(e) => e.target.select()} />}
      {!ended && <button onClick={copy}>{copied ? "Copied" : "Copy link"}</button>}
      <button onClick={onLeave}>{ended ? "Close" : "Leave room"}</button>
    </div>
  );
}
