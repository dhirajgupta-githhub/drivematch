import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomState } from "./types";

const ROOM_NOT_FOUND = 4404;
const ROOM_FULL = 4409;

/** One id per browser tab, so a reconnect does not count as a new person or a new vote. */
const personId = Math.random().toString(36).slice(2) + Date.now().toString(36);

export type RoomStatus = "connecting" | "live" | "ended" | "full";

/** Keeps a live connection to a room and reconnects if it drops. */
export function useRoom(code: string | null) {
  const [state, setState] = useState<RoomState | null>(null);
  const [status, setStatus] = useState<RoomStatus>("connecting");
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!code) { setState(null); return; }
    let stopped = false;
    let timer: number;

    function connect() {
      setStatus("connecting");
      const protocol = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(
        `${protocol}://${location.host}/api/rooms/${encodeURIComponent(code!)}/live?person=${personId}`);
      socket.current = ws;
      ws.onmessage = (event) => {
        if (stopped) return;
        setState(JSON.parse(event.data));
        setStatus("live");
      };
      ws.onclose = (event) => {
        if (stopped) return;
        if (event.code === ROOM_NOT_FOUND) setStatus("ended");
        else if (event.code === ROOM_FULL) setStatus("full");
        else { setStatus("connecting"); timer = window.setTimeout(connect, 2000); }
      };
    }
    connect();
    return () => { stopped = true; clearTimeout(timer); socket.current?.close(); };
  }, [code]);

  const send = useCallback((message: object) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message));
  }, []);

  return { state, status, send };
}
