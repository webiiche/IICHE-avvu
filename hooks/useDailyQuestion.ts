'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { reportGame } from '@/lib/game-points';
import { answer, currentStreak, quizDay, type QuizRecord } from '@/lib/cheme-quiz';

const STORAGE = 'portal-daily-question:';

/** The answer and the streak stay on this device; only a member's points go to the wing leaderboard. The day is null until it is read. */
export function useDailyQuestion(visitors = false) {
  const [day, setDay] = useState<number | null>(null);
  const [record, setRecord] = useState<QuizRecord | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [member, setMember] = useState(false);

  useEffect(() => {
    let active = true;
    void createClient().auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      if (!active || (!id && !visitors)) return;
      const owner = id ?? 'visitor';
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE + owner) || 'null');
        if (saved && typeof saved.day === 'number') setRecord(saved);
      } catch {}
      setMember(!!id);
      setUserId(owner);
      setDay(quizDay());
    }).catch(() => {});
    // The installed phone app can stay open overnight and come back without reloading.
    const onShow = () => {
      if (!document.hidden) setDay((now) => (now === null ? null : quizDay()));
    };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [visitors]);

  // Counts for the wing leaderboard. Also tried again here if it could not be sent before.
  useEffect(() => {
    if (member && userId && day !== null && record?.day === day) void reportGame(userId, { day, choice: record.choice });
  }, [day, member, record, userId]);

  const choose = (choice: number) => {
    if (day === null) return;
    const next = answer(record, day, choice);
    setRecord(next);
    try {
      if (userId) localStorage.setItem(STORAGE + userId, JSON.stringify(next));
    } catch {}
  };

  return {
    day,
    chosen: day !== null && record?.day === day ? record.choice : null,
    streak: day === null ? 0 : currentStreak(record, day),
    best: record?.best ?? 0,
    choose,
  };
}
