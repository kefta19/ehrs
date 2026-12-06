"use client";

import { useState, useEffect } from "react";

interface CountdownTimerProps {
  endTime: Date;
  className?: string;
  expiredLabel?: string;
}

export function CountdownTimer({
  endTime,
  className = "",
  expiredLabel = "Out of Bid",
}: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    expired: boolean;
  } | null>(null);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = Date.now();
      const end = new Date(endTime).getTime();
      const difference = end - now;

      if (!Number.isFinite(end) || difference <= 0) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      return { days, hours, minutes, seconds, expired: false };
    };

    const initTimer = window.setTimeout(() => {
      setTimeLeft(calculateTimeLeft());
    }, 0);
    const timer = window.setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(timer);
    };
  }, [endTime]);

  if (!timeLeft) {
    return (
      <span className={`font-semibold text-slate-500 dark:text-slate-400 tabular-nums ${className}`}>
        --:--:--
      </span>
    );
  }

  if (timeLeft.expired) {
    return (
      <span className={`text-red-600 dark:text-red-400 font-semibold ${className}`}>
        {expiredLabel}
      </span>
    );
  }

  const formatTime = (value: number) => value.toString().padStart(2, "0");

  if (timeLeft.days > 0) {
    return (
      <span className={`font-semibold text-slate-700 dark:text-slate-300 tabular-nums ${className}`}>
        {timeLeft.days}d {formatTime(timeLeft.hours)}h {formatTime(timeLeft.minutes)}m {formatTime(timeLeft.seconds)}s
      </span>
    );
  }

  return (
    <span className={`font-semibold text-slate-700 dark:text-slate-300 tabular-nums ${className}`}>
      {formatTime(timeLeft.hours)}:{formatTime(timeLeft.minutes)}:{formatTime(timeLeft.seconds)}
    </span>
  );
}
