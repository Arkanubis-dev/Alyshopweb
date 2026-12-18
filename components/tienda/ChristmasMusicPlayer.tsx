"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Music2, Pause, Play, SkipForward, VolumeX } from "lucide-react";
import {
  CHRISTMAS_TRACKS,
  ChristmasAmbientEngine,
  ChristmasTrack,
} from "@/lib/christmas-audio";

const MUTE_STORAGE_KEY = "alyshop-xmas-music-muted";

export function ChristmasMusicPlayer() {
  const engineRef = useRef<ChristmasAmbientEngine | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [userMuted, setUserMuted] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<ChristmasTrack>(
    CHRISTMAS_TRACKS[0]
  );

  useEffect(() => {
    const savedMute =
      typeof window !== "undefined" &&
      window.localStorage.getItem(MUTE_STORAGE_KEY) === "true";

    const engine = new ChristmasAmbientEngine((track) => {
      setCurrentTrack(track);
    });
    engineRef.current = engine;

    if (savedMute) {
      // Sync state cleanly inside async microtask to respect React hooks rules
      Promise.resolve().then(() => setUserMuted(true));
    }

    // Attempt immediate soft playback; if blocked by autoplay policy, start automatically
    // on the user's very first interaction (tap, click, scroll/keydown) unless muted.
    let unlocked = false;
    const tryAutoUnlock = async () => {
      if (unlocked) return;
      if (
        typeof window !== "undefined" &&
        window.localStorage.getItem(MUTE_STORAGE_KEY) === "true"
      ) {
        return;
      }
      const ok = await engine.start();
      if (ok) {
        unlocked = true;
        setIsPlaying(true);
        removeListeners();
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "touchstart",
      "click",
      "keydown",
    ];
    const removeListeners = () => {
      for (const ev of events) {
        window.removeEventListener(ev, tryAutoUnlock);
      }
    };

    if (!savedMute) {
      tryAutoUnlock();
      for (const ev of events) {
        window.addEventListener(ev, tryAutoUnlock, { passive: true });
      }
    }

    return () => {
      removeListeners();
      engine.dispose();
    };
  }, []);

  const handleTogglePlay = async () => {
    const engine = engineRef.current;
    if (!engine) return;

    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
      setUserMuted(true);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(MUTE_STORAGE_KEY, "true");
      }
    } else {
      setUserMuted(false);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(MUTE_STORAGE_KEY, "false");
      }
      const ok = await engine.start();
      if (ok) setIsPlaying(true);
    }
  };

  const handleNext = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!isPlaying) {
      setUserMuted(false);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(MUTE_STORAGE_KEY, "false");
      }
      const ok = await engine.start();
      if (ok) setIsPlaying(true);
    }
    engine.nextTrack();
  };

  return (
    <div className="print:hidden fixed bottom-20 left-3 lg:bottom-6 lg:left-6 z-40 pointer-events-auto">
      <div className="flex items-center gap-1.5 pl-1.5 pr-1.5 py-1.5 rounded-full bg-white/92 backdrop-blur-md border border-[#E6DCEB] shadow-lg text-xs transition-all hover:shadow-xl">
        <Image
          src="/christmas/reindeer.png"
          alt="Renito navideño"
          width={26}
          height={26}
          className={`w-6 h-6 object-contain shrink-0 ${
            isPlaying ? "animate-aly-float" : ""
          }`}
        />
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={
            isPlaying ? "Pausar música navideña" : "Reproducir música navideña"
          }
          className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
            isPlaying
              ? "bg-gradient-to-br from-[#6D4BB8] to-[#F472A8] text-white"
              : "bg-[#EEEAFB] text-[#6D4BB8]"
          }`}
        >
          {isPlaying ? (
            <Pause className="w-3.5 h-3.5" />
          ) : userMuted ? (
            <VolumeX className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3.5 h-3.5 ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={handleTogglePlay}
          className="hidden sm:flex flex-col items-start text-left pr-1 cursor-pointer max-w-[140px]"
        >
          <span className="text-[10px] font-extrabold text-[#6D4BB8] leading-tight flex items-center gap-1">
            <Music2
              className={`w-3 h-3 text-[#F472A8] ${
                isPlaying ? "animate-pulse" : ""
              }`}
            />
            <span>{isPlaying ? "Navidad Ambient" : "Música Navideña"}</span>
          </span>
          <span className="text-[10px] text-[#7A7590] truncate w-full">
            {isPlaying ? currentTrack.title : "Toca para activar"}
          </span>
        </button>

        <button
          type="button"
          onClick={handleNext}
          title="Siguiente melodía navideña"
          aria-label="Siguiente melodía navideña"
          className="w-6 h-6 rounded-full hover:bg-[#FAF5FB] text-[#7A7590] hover:text-[#6D4BB8] flex items-center justify-center cursor-pointer shrink-0"
        >
          <SkipForward className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
