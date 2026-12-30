"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BentoPicker } from "@/components/bento/index.js";
import {
  ALARM_QUICK_CHIPS,
  ALARM_REPEAT_MODES,
  ALARMS_STORAGE_KEY,
  CD_HISTORY_STORAGE_KEY,
  COUNTDOWN_PRESETS,
  DEFAULT_ALARMS,
  RING_CIRCUMFERENCE,
  computeAlarmBentoSpans,
  formatRemainMinutes,
  formatStopwatch,
  getAlarmPeriodMeta,
  getMinutesUntilAlarm,
  getNextRepeatMode,
  isAlarmScheduledOnDay,
  loadStoredList,
  saveStoredList,
} from "../utils/clockUtils.js";
import {
  isAudioPlaying,
  pad,
  playSoundEffect,
  stopCurrentAudio,
} from "../utils/utilCore.js";

const REPEAT_PICKER_OPTIONS = ALARM_REPEAT_MODES.map((mode) => ({
  value: mode,
  label: mode,
}));

function buildAnchorDate(anchorParts) {
  return new Date(
    anchorParts.year,
    anchorParts.month - 1,
    anchorParts.day,
    anchorParts.hour ?? 8,
    0,
    0
  );
}

/**
 * ClockPanel — Port 1:1 Mục 1 (util-clock.js & _util-clock.scss):
 * 1.1. Đồng hồ bấm giờ (Stopwatch — chuẩn 1/100s, phím tắt Space / L, phân tích Nhanh/Chậm/TB)
 * 1.2. Đồng hồ đếm ngược (Countdown — SVG vòng tròn, cảnh báo 10s cuối, Title tab, nhạc riêng, lịch sử)
 * 1.3. Đồng hồ báo thức (Alarm — giờ live SSR-safe, Bento Deck 12 cột, lặp 1 chạm, sửa nhanh, báo lại 5 phút)
 */
export function ClockPanel({ activeSub = "stopwatch", isActive = true, anchorParts }) {
  // ==================== 1.1. STOPWATCH STATE ====================
  const [swRunning, setSwRunning] = useState(false);
  const [swState, setSwState] = useState("idle"); // "idle" | "running" | "paused"
  const [swElapsedMs, setSwElapsedMs] = useState(0);
  const [swLaps, setSwLaps] = useState([]);

  const swStartTimeRef = useRef(0);
  const swElapsedRef = useRef(0);
  const swTimerRef = useRef(null);

  const handleSwToggle = useCallback(() => {
    setSwRunning((prevRunning) => {
      if (!prevRunning) {
        swStartTimeRef.current = performance.now() - swElapsedRef.current;
        setSwState("running");
        if (swTimerRef.current) clearInterval(swTimerRef.current);
        swTimerRef.current = window.setInterval(() => {
          const nextMs = performance.now() - swStartTimeRef.current;
          swElapsedRef.current = nextMs;
          setSwElapsedMs(nextMs);
        }, 30);
        return true;
      }
      if (swTimerRef.current) {
        clearInterval(swTimerRef.current);
        swTimerRef.current = null;
      }
      setSwState("paused");
      return false;
    });
  }, []);

  const handleSwLap = useCallback(() => {
    if (!swRunning) return;
    const currentMs = swElapsedRef.current;
    setSwLaps((prev) => {
      const prevTotalMs = prev[0]?.totalMs || 0;
      const lapMs = Math.max(10, currentMs - prevTotalMs);
      const lapFmt = formatStopwatch(lapMs);
      const totalFmt = formatStopwatch(currentMs);
      return [
        {
          idx: prev.length + 1,
          lapMs,
          totalMs: currentMs,
          lapStr: `${lapFmt.main}${lapFmt.ms}`,
          totalStr: `${totalFmt.main}${totalFmt.ms}`,
        },
        ...prev,
      ];
    });
  }, [swRunning]);

  const handleSwReset = useCallback(() => {
    if (swTimerRef.current) {
      clearInterval(swTimerRef.current);
      swTimerRef.current = null;
    }
    swElapsedRef.current = 0;
    setSwRunning(false);
    setSwState("idle");
    setSwElapsedMs(0);
    setSwLaps([]);
  }, []);

  const swStats = useMemo(() => {
    if (!swLaps.length) {
      return {
        best: null,
        worst: null,
        avgMs: 0,
        maxLapMs: 1,
      };
    }
    let best = swLaps[0];
    let worst = swLaps[0];
    let sum = 0;
    swLaps.forEach((l) => {
      sum += l.lapMs;
      if (l.lapMs < best.lapMs) best = l;
      if (l.lapMs > worst.lapMs) worst = l;
    });
    return {
      best,
      worst,
      avgMs: sum / swLaps.length,
      maxLapMs: Math.max(1, worst.lapMs),
    };
  }, [swLaps]);

  const swDisplay = formatStopwatch(swElapsedMs);

  // ==================== 1.2. COUNTDOWN STATE ====================
  const [cdHours, setCdHours] = useState(0);
  const [cdMinutes, setCdMinutes] = useState(5);
  const [cdSeconds, setCdSeconds] = useState(0);
  const [cdTitle, setCdTitle] = useState("");
  const [cdActiveTitle, setCdActiveTitle] = useState("Đồng hồ đếm ngược");
  const [cdTotalSec, setCdTotalSec] = useState(300);
  const [cdRemainingSec, setCdRemainingSec] = useState(300);
  const [cdRunning, setCdRunning] = useState(false);
  const [cdHasStartedSession, setCdHasStartedSession] = useState(false);
  const [cdState, setCdState] = useState("idle"); // "idle" | "running" | "paused" | "done"
  const [cdEndAtLabel, setCdEndAtLabel] = useState("Sẵn sàng đếm ngược");
  const [cdHistory, setCdHistory] = useState([]);
  const [cdSoundLabel, setCdSoundLabel] = useState("Chuông mặc định (Tiếng chuông thanh)");
  const [cdSoundIsCustom, setCdSoundIsCustom] = useState(false);
  const [testingSoundKey, setTestingSoundKey] = useState(null); // "cd" | "al" | null

  const cdAudioUrlRef = useRef("");
  const cdAudioInputRef = useRef(null);
  const cdTimerRef = useRef(null);
  const cdBaseDocTitleRef = useRef("");
  const testSoundResetTimerRef = useRef(null);

  // ==================== 1.3. ALARM STATE ====================
  const [alarmsList, setAlarmsList] = useState(DEFAULT_ALARMS);
  const [alHour, setAlHour] = useState(6);
  const [alMinute, setAlMinute] = useState(30);
  const [alTitle, setAlTitle] = useState("");
  const [alRepeat, setAlRepeat] = useState("Hằng ngày");
  const [editingAlarmId, setEditingAlarmId] = useState(null);
  const [alHint, setAlHint] = useState("");
  const [alSoundLabel, setAlSoundLabel] = useState("Chuông mặc định (Tiếng chuông thanh)");
  const [alSoundIsCustom, setAlSoundIsCustom] = useState(false);
  const [ringingAlarmTitle, setRingingAlarmTitle] = useState("");
  const [spinningRepeatId, setSpinningRepeatId] = useState(null);
  const [nowTick, setNowTick] = useState(() => buildAnchorDate(anchorParts));
  const [hasMountedClock, setHasMountedClock] = useState(false);

  const alAudioUrlRef = useRef("");
  const alAudioInputRef = useRef(null);
  const alComposerRef = useRef(null);
  const alHintTimerRef = useRef(null);
  const triggeredAlarmMinuteMapRef = useRef(new Map());
  const alarmsListRef = useRef(alarmsList);
  alarmsListRef.current = alarmsList;

  // Hydrate localStorage + base document.title sau mount (chống Hydration Error #418)
  useEffect(() => {
    setHasMountedClock(true);
    setNowTick(new Date());
    cdBaseDocTitleRef.current = document.title;
    setCdHistory(loadStoredList(CD_HISTORY_STORAGE_KEY, []));
    setAlarmsList(loadStoredList(ALARMS_STORAGE_KEY, DEFAULT_ALARMS));

    return () => {
      if (swTimerRef.current) clearInterval(swTimerRef.current);
      if (cdTimerRef.current) clearInterval(cdTimerRef.current);
      if (alHintTimerRef.current) clearTimeout(alHintTimerRef.current);
      if (testSoundResetTimerRef.current) clearTimeout(testSoundResetTimerRef.current);
      stopCurrentAudio();
      if (cdAudioUrlRef.current) URL.revokeObjectURL(cdAudioUrlRef.current);
      if (alAudioUrlRef.current) URL.revokeObjectURL(alAudioUrlRef.current);
      if (cdBaseDocTitleRef.current) {
        document.title = cdBaseDocTitleRef.current;
      }
    };
  }, []);

  // Đồng bộ document.title khi Countdown đang chạy
  useEffect(() => {
    if (typeof document === "undefined" || !hasMountedClock) return;
    if (!cdRunning) {
      if (cdBaseDocTitleRef.current) {
        document.title = cdBaseDocTitleRef.current;
      }
      return;
    }
    const safeSec = Math.max(0, cdRemainingSec);
    const h = Math.floor(safeSec / 3600);
    const m = Math.floor((safeSec % 3600) / 60);
    const s = safeSec % 60;
    const clockStr = h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
    document.title = `[${clockStr}] ${cdTitle.trim() || "Đếm ngược"}`;
  }, [cdRunning, cdRemainingSec, cdTitle, hasMountedClock]);

  // Đồng hồ thực & kiểm tra đổ chuông báo thức từng giây (chỉ chạy sau mount)
  useEffect(() => {
    if (!hasMountedClock) return undefined;

    const timer = window.setInterval(() => {
      const cur = new Date();
      setNowTick(cur);

      const minuteKey = `${cur.getFullYear()}-${cur.getMonth()}-${cur.getDate()}-${cur.getHours()}-${cur.getMinutes()}`;
      let changedOneTime = false;
      const nextAlarms = alarmsListRef.current.map((a) => {
        if (!a.enabled) return a;
        if (a.hour !== cur.getHours() || a.minute !== cur.getMinutes()) return a;
        if (!isAlarmScheduledOnDay(a.repeat, cur.getDay())) return a;
        if (triggeredAlarmMinuteMapRef.current.get(a.id) === minuteKey) return a;

        triggeredAlarmMinuteMapRef.current.set(a.id, minuteKey);
        setRingingAlarmTitle(`${pad(a.hour)}:${pad(a.minute)} — ${a.title}`);
        playSoundEffect(alAudioUrlRef.current);

        if (a.repeat === "Chỉ một lần") {
          changedOneTime = true;
          return { ...a, enabled: false };
        }
        return a;
      });

      if (changedOneTime) {
        setAlarmsList(nextAlarms);
        saveStoredList(ALARMS_STORAGE_KEY, nextAlarms);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [hasMountedClock]);

  const showAlarmHint = useCallback((msg) => {
    setAlHint(msg);
    if (alHintTimerRef.current) clearTimeout(alHintTimerRef.current);
    alHintTimerRef.current = window.setTimeout(() => {
      setAlHint("");
    }, 3000);
  }, []);

  const handleToggleTestSound = useCallback(
    (kind) => {
      const customUrl = kind === "cd" ? cdAudioUrlRef.current : alAudioUrlRef.current;

      if (testingSoundKey === kind && isAudioPlaying()) {
        stopCurrentAudio();
        if (testSoundResetTimerRef.current) clearTimeout(testSoundResetTimerRef.current);
        setTestingSoundKey(null);
        return;
      }

      if (testSoundResetTimerRef.current) clearTimeout(testSoundResetTimerRef.current);
      setTestingSoundKey(kind);

      if (customUrl) {
        playSoundEffect(customUrl, { onEnded: () => setTestingSoundKey(null) });
      } else {
        playSoundEffect("");
        testSoundResetTimerRef.current = window.setTimeout(() => {
          setTestingSoundKey(null);
        }, 1000);
      }
    },
    [testingSoundKey]
  );

  // ==================== COUNTDOWN HANDLERS ====================
  const applyCountdownSeconds = useCallback((totalSec, customLabel = "") => {
    const safeTotal = Math.max(0, Number(totalSec) || 0);
    setCdHours(Math.floor(safeTotal / 3600));
    setCdMinutes(Math.floor((safeTotal % 3600) / 60));
    setCdSeconds(safeTotal % 60);
    if (customLabel) setCdTitle(customLabel);
    setCdHasStartedSession(false);
    setCdTotalSec(Math.max(1, safeTotal));
    setCdRemainingSec(safeTotal);
    setCdState("idle");
  }, []);

  const handleCdInputChange = useCallback(
    (part, rawVal) => {
      if (cdRunning) return;
      const maxMap = { h: 99, m: 59, s: 59 };
      const parsed = Math.floor(Number(rawVal) || 0);
      const clamped = Math.min(maxMap[part], Math.max(0, parsed));
      const nextH = part === "h" ? clamped : cdHours;
      const nextM = part === "m" ? clamped : cdMinutes;
      const nextS = part === "s" ? clamped : cdSeconds;
      setCdHours(nextH);
      setCdMinutes(nextM);
      setCdSeconds(nextS);
      const total = Math.max(0, nextH * 3600 + nextM * 60 + nextS);
      setCdHasStartedSession(false);
      setCdRemainingSec(total);
      setCdTotalSec(Math.max(1, total));
      setCdState("idle");
    },
    [cdRunning, cdHours, cdMinutes, cdSeconds]
  );

  const handleCdToggle = useCallback(() => {
    stopCurrentAudio();
    setTestingSoundKey(null);

    if (!cdRunning) {
      const configuredSec = Math.max(1, cdHours * 3600 + cdMinutes * 60 + cdSeconds);
      const titleText = cdTitle.trim() || "Đồng hồ đếm ngược";
      const startSec = cdHasStartedSession && cdRemainingSec > 0 ? cdRemainingSec : configuredSec;
      const totalForRun = cdHasStartedSession && cdRemainingSec > 0 ? cdTotalSec : configuredSec;

      if (!cdHasStartedSession || cdRemainingSec <= 0) {
        setCdTotalSec(configuredSec);
        setCdRemainingSec(configuredSec);
        setCdHasStartedSession(true);

        const now = new Date();
        const nextEntry = {
          idx: Date.now(),
          title: titleText,
          seconds: configuredSec,
          duration: `${pad(Math.floor(configuredSec / 3600))}:${pad(Math.floor((configuredSec % 3600) / 60))}:${pad(configuredSec % 60)}`,
          startedAt: `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
        };
        setCdHistory((prev) => {
          const updated = [nextEntry, ...prev].slice(0, 12);
          saveStoredList(CD_HISTORY_STORAGE_KEY, updated);
          return updated;
        });
      }

      const finishTime = new Date(Date.now() + startSec * 1000);
      setCdActiveTitle(titleText);
      setCdEndAtLabel(
        `Kết thúc lúc ${pad(finishTime.getHours())}:${pad(finishTime.getMinutes())}:${pad(finishTime.getSeconds())}`
      );
      setCdRunning(true);
      setCdState("running");

      if (cdTimerRef.current) clearInterval(cdTimerRef.current);
      let rem = startSec;
      cdTimerRef.current = window.setInterval(() => {
        rem = Math.max(0, rem - 1);
        setCdRemainingSec(rem);
        if (rem <= 0) {
          clearInterval(cdTimerRef.current);
          cdTimerRef.current = null;
          setCdRunning(false);
          setCdHasStartedSession(false);
          setCdState("done");
          setCdEndAtLabel("Đã hoàn tất hẹn giờ!");
          playSoundEffect(cdAudioUrlRef.current);
        }
      }, 1000);
      void totalForRun;
      return;
    }

    if (cdTimerRef.current) {
      clearInterval(cdTimerRef.current);
      cdTimerRef.current = null;
    }
    setCdRunning(false);
    setCdState("paused");
    setCdEndAtLabel("Đang tạm dừng");
  }, [cdRunning, cdHours, cdMinutes, cdSeconds, cdTitle, cdHasStartedSession, cdRemainingSec, cdTotalSec]);

  const handleCdReset = useCallback(() => {
    stopCurrentAudio();
    setTestingSoundKey(null);
    if (cdTimerRef.current) {
      clearInterval(cdTimerRef.current);
      cdTimerRef.current = null;
    }
    const configuredSec = cdHours * 3600 + cdMinutes * 60 + cdSeconds;
    setCdRunning(false);
    setCdHasStartedSession(false);
    setCdRemainingSec(configuredSec);
    setCdTotalSec(Math.max(1, configuredSec));
    setCdState("idle");
    setCdEndAtLabel("Nhấn Bắt đầu để đếm ngược");
  }, [cdHours, cdMinutes, cdSeconds]);

  const handleCdAudioUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (cdAudioUrlRef.current) URL.revokeObjectURL(cdAudioUrlRef.current);
    cdAudioUrlRef.current = URL.createObjectURL(file);
    setCdSoundLabel(`Nhạc riêng: ${file.name}`);
    setCdSoundIsCustom(true);
    handleToggleTestSound("cd");
  };

  // Phím tắt nhanh Space / L khi đang ở Tab Đồng hồ
  useEffect(() => {
    if (!isActive) return undefined;
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector(".day-term-modal")) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) {
        return;
      }
      if (e.code === "Space") {
        if (activeSub === "stopwatch") {
          e.preventDefault();
          handleSwToggle();
        } else if (activeSub === "timer") {
          e.preventDefault();
          handleCdToggle();
        }
      } else if (e.key.toLowerCase() === "l" && activeSub === "stopwatch" && swRunning) {
        e.preventDefault();
        handleSwLap();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isActive, activeSub, swRunning, handleSwToggle, handleSwLap, handleCdToggle]);

  // ==================== ALARM HANDLERS ====================
  const handleAlAudioUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (alAudioUrlRef.current) URL.revokeObjectURL(alAudioUrlRef.current);
    alAudioUrlRef.current = URL.createObjectURL(file);
    setAlSoundLabel(`Nhạc riêng: ${file.name}`);
    setAlSoundIsCustom(true);
    handleToggleTestSound("al");
  };

  const handleExitAlarmEdit = useCallback(() => {
    setEditingAlarmId(null);
  }, []);

  const handleEnterAlarmEdit = useCallback((alarm) => {
    setEditingAlarmId(alarm.id);
    setAlHour(alarm.hour);
    setAlMinute(alarm.minute);
    setAlTitle(alarm.title || "");
    setAlRepeat(alarm.repeat || "Hằng ngày");
    alComposerRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, []);

  const handleSaveAlarm = useCallback(() => {
    const safeH = Math.min(23, Math.max(0, Number(alHour) || 0));
    const safeM = Math.min(59, Math.max(0, Number(alMinute) || 0));
    const titleVal = alTitle.trim() || "Nhắc nhở báo thức";
    const repeatVal = ALARM_REPEAT_MODES.includes(alRepeat) ? alRepeat : "Hằng ngày";

    if (editingAlarmId !== null) {
      const targetId = editingAlarmId;
      setAlarmsList((prev) => {
        const updated = prev.map((a) =>
          a.id === targetId
            ? { ...a, hour: safeH, minute: safeM, title: titleVal, repeat: repeatVal, enabled: true }
            : a
        );
        saveStoredList(ALARMS_STORAGE_KEY, updated);
        return updated;
      });
      triggeredAlarmMinuteMapRef.current.delete(targetId);
      setEditingAlarmId(null);
      showAlarmHint(
        `Đã cập nhật báo thức ${pad(safeH)}:${pad(safeM)} (${formatRemainMinutes(getMinutesUntilAlarm({ hour: safeH, minute: safeM, repeat: repeatVal }, new Date()))}).`
      );
      return;
    }

    const dup = alarmsList.find(
      (a) => a.hour === safeH && a.minute === safeM && a.repeat === repeatVal && a.title === titleVal
    );
    if (dup) {
      const updated = alarmsList.map((a) => (a.id === dup.id ? { ...a, enabled: true } : a));
      setAlarmsList(updated);
      saveStoredList(ALARMS_STORAGE_KEY, updated);
      showAlarmHint(`Báo thức ${pad(safeH)}:${pad(safeM)} (${titleVal}) đã có sẵn và đang được bật!`);
      return;
    }

    const newAlarm = {
      id: Date.now(),
      hour: safeH,
      minute: safeM,
      title: titleVal,
      repeat: repeatVal,
      enabled: true,
    };
    const updated = [...alarmsList, newAlarm];
    setAlarmsList(updated);
    saveStoredList(ALARMS_STORAGE_KEY, updated);
    showAlarmHint(
      `Đã lưu báo thức ${pad(safeH)}:${pad(safeM)} (${formatRemainMinutes(getMinutesUntilAlarm(newAlarm, new Date()))}).`
    );
  }, [alHour, alMinute, alTitle, alRepeat, editingAlarmId, alarmsList, showAlarmHint]);

  const handleCycleAlarmRepeat = useCallback(
    (id) => {
      let nextModeLabel = "";
      setAlarmsList((prev) => {
        const updated = prev.map((a) => {
          if (a.id !== id) return a;
          nextModeLabel = getNextRepeatMode(a.repeat || "Hằng ngày");
          return { ...a, repeat: nextModeLabel };
        });
        saveStoredList(ALARMS_STORAGE_KEY, updated);
        return updated;
      });
      setSpinningRepeatId(id);
      window.setTimeout(() => {
        setSpinningRepeatId((prev) => (prev === id ? null : prev));
      }, 360);
      if (nextModeLabel) {
        showAlarmHint(`Đã chuyển chế độ lặp sang: ${nextModeLabel}`);
      }
    },
    [showAlarmHint]
  );

  const handleToggleAlarm = useCallback((id) => {
    setAlarmsList((prev) => {
      const updated = prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a));
      saveStoredList(ALARMS_STORAGE_KEY, updated);
      return updated;
    });
  }, []);

  const handleDeleteAlarm = useCallback(
    (id) => {
      setAlarmsList((prev) => {
        const updated = prev.filter((a) => a.id !== id);
        saveStoredList(ALARMS_STORAGE_KEY, updated);
        return updated;
      });
      triggeredAlarmMinuteMapRef.current.delete(id);
      if (editingAlarmId === id) setEditingAlarmId(null);
    },
    [editingAlarmId]
  );

  const handleSnoozeAlarm = useCallback(() => {
    stopCurrentAudio();
    setRingingAlarmTitle("");
    const snoozeTime = new Date(Date.now() + 5 * 60000);
    const newAlarm = {
      id: Date.now(),
      hour: snoozeTime.getHours(),
      minute: snoozeTime.getMinutes(),
      title: "Báo lại sau 5 phút (Snooze)",
      repeat: "Chỉ một lần",
      enabled: true,
    };
    setAlarmsList((prev) => {
      const updated = [...prev, newAlarm];
      saveStoredList(ALARMS_STORAGE_KEY, updated);
      return updated;
    });
  }, []);

  // Derived Countdown values
  const cdSafeSec = Math.max(0, cdRemainingSec);
  const cdDispH = Math.floor(cdSafeSec / 3600);
  const cdDispM = Math.floor((cdSafeSec % 3600) / 60);
  const cdDispS = cdSafeSec % 60;
  const cdRatio = cdTotalSec > 0 ? Math.min(1, Math.max(0, cdSafeSec / cdTotalSec)) : 0;
  const cdPct = Math.round(cdRatio * 100);
  const cdDashOffset = RING_CIRCUMFERENCE * (1 - cdRatio);
  const cdWarning = cdRunning && cdSafeSec > 0 && cdSafeSec <= 10;

  const cdStatusLabel =
    cdState === "running"
      ? "Đang đếm ngược"
      : cdState === "paused"
        ? "Tạm dừng"
        : cdState === "done"
          ? "Đã hết giờ!"
          : "Đang chờ";

  // Derived Alarm values
  const activeAlarms = useMemo(
    () =>
      alarmsList
        .filter((a) => a.enabled)
        .map((a) => ({ ...a, remainMin: getMinutesUntilAlarm(a, nowTick) }))
        .sort((a, b) => a.remainMin - b.remainMin),
    [alarmsList, nowTick]
  );
  const nextAlarm = activeAlarms[0] || null;
  const sortedAlarms = useMemo(
    () =>
      [...alarmsList].sort((a, b) => {
        if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
        return getMinutesUntilAlarm(a, nowTick) - getMinutesUntilAlarm(b, nowTick);
      }),
    [alarmsList, nowTick]
  );
  const alarmBentoSpans = computeAlarmBentoSpans(sortedAlarms.length);
  const liveClockText = `Giờ hiện tại: ${pad(nowTick.getHours())}:${pad(nowTick.getMinutes())}:${pad(nowTick.getSeconds())}`;

  return (
    <section className="util-panel" id="panel-clock" data-panel-cat="clock" aria-label="Công cụ Đồng hồ">
      {/* ==================== 1.1. ĐỒNG HỒ BẤM GIỜ (STOPWATCH) ==================== */}
      <div className="util-subpanel" data-subpanel="stopwatch" hidden={activeSub !== "stopwatch"}>
        <div className="util-card">
          <header className="util-card__head">
            <div>
              <h2 className="util-card__title">Đồng Hồ Bấm Giờ Trực Tuyến (Stopwatch)</h2>
              <p className="util-card__sub">
                Đo chính xác tới 1/100 giây, lưu từng vòng (Lap) và tự động phân tích vòng nhanh nhất, chậm nhất, trung bình
              </p>
            </div>
            <span className="util-card__tag" id="sw-head-badge" data-clock-state={swState}>
              {swState === "running"
                ? "Đang chạy"
                : swState === "paused"
                  ? "Tạm dừng"
                  : "Chuẩn 1/100s"}
            </span>
          </header>

          <div className="util-sw-bento" id="sw-bento-root" data-clock-state={swState}>
            {/* HERO STOPWATCH (7 CỘT) */}
            <div className="util-sw-hero">
              <div className="util-sw-hero__top">
                <span className="util-clock-stage__tag">
                  <span className="util-live-dot" aria-hidden="true" />
                  <span id="sw-status-text">
                    {swState === "running"
                      ? "Đang bấm giờ..."
                      : swState === "paused"
                        ? "Đang tạm dừng"
                        : "Sẵn sàng bấm giờ"}
                  </span>
                </span>

                <span className="util-sw-hero__hint">
                  Phím tắt: <kbd>Space</kbd> Chạy / Dừng • <kbd>L</kbd> Ngắt vòng
                </span>
              </div>

              <div className="util-sw-hero__stage">
                <div className="util-sw-hero__digits" aria-live="off">
                  <span id="sw-main-display">{swDisplay.main}</span>
                  <small id="sw-ms-display">{swDisplay.ms}</small>
                </div>
              </div>

              <div className="util-sw-hero__dock">
                <button
                  type="button"
                  className="btn util-btn util-btn--primary"
                  id="sw-start-btn"
                  onClick={handleSwToggle}
                >
                  <i
                    className={`util-ico util-ico--sm util-ico--${swRunning ? "pause" : "play"}`}
                    aria-hidden="true"
                  />
                  <span>
                    {swRunning ? "Tạm dừng" : swState === "paused" ? "Tiếp tục" : "Bắt đầu"}
                  </span>
                </button>

                <button
                  type="button"
                  className="btn util-btn util-btn--secondary"
                  id="sw-lap-btn"
                  disabled={!swRunning}
                  onClick={handleSwLap}
                >
                  <i className="util-ico util-ico--sm util-ico--flag" aria-hidden="true" />
                  <span>Ngắt (Vòng)</span>
                </button>

                <button
                  type="button"
                  className="btn util-btn util-btn--outline"
                  id="sw-reset-btn"
                  onClick={handleSwReset}
                >
                  <i className="util-ico util-ico--sm util-ico--rotate-ccw" aria-hidden="true" />
                  <span>Đặt lại</span>
                </button>
              </div>
            </div>

            {/* CỘT PHẢI: 4 THỐNG KÊ + BẢNG VÒNG (5 CỘT) */}
            <div className="util-sw-side">
              <div className="util-sw-stats">
                <article className="util-sw-stat util-sw-stat--accent">
                  <span className="util-sw-stat__label">Số vòng</span>
                  <strong className="util-sw-stat__val" id="sw-stat-count">
                    {pad(swLaps.length)}
                  </strong>
                  <span className="util-sw-stat__sub">Laps đã lưu</span>
                </article>

                <article className="util-sw-stat util-sw-stat--best">
                  <div className="util-sw-stat__head">
                    <span className="util-sw-stat__label">Nhanh nhất</span>
                    <span className="util-sw-stat__pill" id="sw-stat-best-tag">
                      {swStats.best ? `Vòng #${pad(swStats.best.idx)}` : "Chưa có"}
                    </span>
                  </div>
                  <strong className="util-sw-stat__val" id="sw-stat-best">
                    {swStats.best ? formatStopwatch(swStats.best.lapMs).compact : "--:--.--"}
                  </strong>
                </article>

                <article className="util-sw-stat util-sw-stat--worst">
                  <div className="util-sw-stat__head">
                    <span className="util-sw-stat__label">Chậm nhất</span>
                    <span className="util-sw-stat__pill" id="sw-stat-worst-tag">
                      {swStats.worst ? `Vòng #${pad(swStats.worst.idx)}` : "Chưa có"}
                    </span>
                  </div>
                  <strong className="util-sw-stat__val" id="sw-stat-worst">
                    {swStats.worst ? formatStopwatch(swStats.worst.lapMs).compact : "--:--.--"}
                  </strong>
                </article>

                <article className="util-sw-stat util-sw-stat--avg">
                  <div className="util-sw-stat__avg-info">
                    <span className="util-sw-stat__label">Trung bình / Vòng</span>
                    <span className="util-sw-stat__sub">Nhịp độ bình quân</span>
                  </div>
                  <strong className="util-sw-stat__val" id="sw-stat-avg">
                    {swLaps.length ? formatStopwatch(swStats.avgMs).compact : "--:--.--"}
                  </strong>
                </article>
              </div>

              <div className="util-sw-laps">
                <div className="util-sw-laps__head">
                  <h3 className="util-sw-laps__title">Lịch sử ngắt vòng (Laps)</h3>
                  <span className="util-sw-laps__col-hint">Vòng • Tổng</span>
                </div>

                <div className="util-sw-laps__body" id="sw-laps-body" role="list">
                  {swLaps.length === 0 ? (
                    <p className="util-data-table__empty">
                      Chưa có vòng nào. Nhấn <strong>Bắt đầu</strong> và <strong>Ngắt (Vòng)</strong>{" "}
                      để xem phân tích tốc độ.
                    </p>
                  ) : (
                    swLaps.map((l) => {
                      let rank = "normal";
                      let rankLabel = "";
                      if (swLaps.length >= 2 && swStats.best && l.idx === swStats.best.idx) {
                        rank = "best";
                        rankLabel = "Nhanh nhất";
                      } else if (swLaps.length >= 2 && swStats.worst && l.idx === swStats.worst.idx) {
                        rank = "worst";
                        rankLabel = "Chậm nhất";
                      }
                      const ratio = Math.max(10, Math.round((l.lapMs / swStats.maxLapMs) * 100));

                      return (
                        <div
                          key={l.idx}
                          className="util-sw-lap-row"
                          role="listitem"
                          data-lap-rank={rank}
                        >
                          <div className="util-sw-lap-row__top">
                            <span className="util-sw-lap-row__left">
                              <strong>Vòng #{pad(l.idx)}</strong>
                              {rankLabel ? (
                                <span className="util-sw-lap-row__badge">{rankLabel}</span>
                              ) : null}
                            </span>
                            <div className="util-sw-lap-row__times">
                              <span>+{l.lapStr}</span>
                              <small>{l.totalStr}</small>
                            </div>
                          </div>
                          <div className="util-sw-lap-row__bar" aria-hidden="true">
                            <div
                              className="util-sw-lap-row__bar-fill"
                              style={{ "--lap-ratio": `${ratio}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== 1.2. ĐỒNG HỒ ĐẾM NGƯỢC (COUNTDOWN) ==================== */}
      <div className="util-subpanel" data-subpanel="timer" hidden={activeSub !== "timer"}>
        <div className="util-card">
          <header className="util-card__head">
            <div>
              <h2 className="util-card__title">Đồng Hồ Đếm Ngược &amp; Hẹn Giờ Pomodoro</h2>
              <p className="util-card__sub">
                Vòng tiến trình trực quan, cảnh báo 10 giây cuối, hiển thị đồng hồ trên tiêu đề tab và hỗ trợ tải nhạc chuông riêng
              </p>
            </div>
            <span className="util-card__tag" id="cd-active-title-label">
              {cdActiveTitle}
            </span>
          </header>

          <div
            className="util-cd-bento"
            id="cd-bento-root"
            data-clock-state={cdState}
            data-clock-warning={String(cdWarning)}
          >
            {/* HERO VÒNG TIẾN TRÌNH (7 CỘT) */}
            <div className="util-cd-hero">
              <div className="util-cd-hero__top">
                <span className="util-clock-stage__tag" id="cd-status-badge" data-clock-state={cdState}>
                  <span className="util-live-dot" aria-hidden="true" />
                  <span>{cdStatusLabel}</span>
                </span>

                <div style={{ display: "inline-flex", alignItems: "center", gap: "0.8rem" }}>
                  <span
                    className="util-cd-hero__bell-wrap"
                    id="cd-done-bell"
                    hidden={cdState !== "done"}
                    aria-hidden="true"
                  >
                    <img
                      src="/assets/icons/bell.svg"
                      alt=""
                      className="util-cd-hero__bell-icon"
                    />
                  </span>
                  <span className="util-cd-hero__pct" id="cd-progress-pct">
                    {cdPct}%
                  </span>
                </div>
              </div>

              <div className="util-cd-ring-stage">
                <svg className="util-cd-ring" viewBox="0 0 260 260" aria-hidden="true">
                  <circle className="util-cd-ring__track" cx="130" cy="130" r="116" />
                  <circle
                    className="util-cd-ring__fill"
                    id="cd-progress-ring"
                    cx="130"
                    cy="130"
                    r="116"
                    style={{
                      strokeDasharray: RING_CIRCUMFERENCE,
                      strokeDashoffset: cdDashOffset,
                    }}
                  />
                </svg>

                <div className="util-cd-ring-stage__inner">
                  <strong className="util-cd-hero__digits" id="cd-display-digits">
                    {`${pad(cdDispH)}:${pad(cdDispM)}:${pad(cdDispS)}`}
                  </strong>
                  <span className="util-cd-hero__end-at" id="cd-end-at-label">
                    {cdEndAtLabel}
                  </span>
                </div>
              </div>

              <div className="util-cd-hero__dock">
                <button
                  type="button"
                  className="btn util-btn util-btn--primary"
                  id="cd-start-btn"
                  onClick={handleCdToggle}
                >
                  <i
                    className={`util-ico util-ico--sm util-ico--${cdRunning ? "pause" : "play"}`}
                    aria-hidden="true"
                  />
                  <span>
                    {cdRunning
                      ? "Tạm dừng"
                      : cdState === "paused"
                        ? "Tiếp tục"
                        : "Bắt đầu hẹn giờ"}
                  </span>
                </button>

                <button
                  type="button"
                  className="btn util-btn util-btn--outline"
                  id="cd-reset-btn"
                  onClick={handleCdReset}
                >
                  <i className="util-ico util-ico--sm util-ico--rotate-ccw" aria-hidden="true" />
                  <span>Đặt lại</span>
                </button>
              </div>
            </div>

            {/* MỐC NHANH BENTO (5 CỘT) */}
            <div className="util-cd-presets-card">
              <div className="util-cd-presets-card__head">
                <h3 className="util-cd-presets-card__title">Chọn nhanh mốc hẹn giờ</h3>
                <span className="util-cd-presets-card__hint">
                  <kbd>Space</kbd> Chạy / Dừng
                </span>
              </div>

              <div className="util-cd-presets-bento" role="group" aria-label="Các mốc hẹn giờ nhanh">
                {COUNTDOWN_PRESETS.map((preset) => {
                  const isMatch = !cdRunning && cdRemainingSec === preset.seconds;
                  return (
                    <button
                      key={preset.seconds}
                      type="button"
                      className={`util-preset-tile${preset.wide ? " util-preset-tile--wide" : ""}${
                        isMatch ? " is-active" : ""
                      }`}
                      data-cd-preset={preset.seconds}
                      aria-pressed={isMatch}
                      disabled={cdRunning}
                      onClick={() => {
                        applyCountdownSeconds(preset.seconds);
                        setCdEndAtLabel("Sẵn sàng đếm ngược");
                      }}
                    >
                      {preset.wide ? (
                        <div className="util-preset-tile__head">
                          <span className="util-preset-tile__tag">{preset.tag}</span>
                          <span className="util-preset-tile__unit">{preset.unit}</span>
                        </div>
                      ) : (
                        <span className="util-preset-tile__tag">{preset.tag}</span>
                      )}
                      <strong className="util-preset-tile__num">{preset.num}</strong>
                      {preset.wide ? (
                        <span className="util-preset-tile__desc">{preset.desc}</span>
                      ) : (
                        <span className="util-preset-tile__unit">{preset.unit}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEPPERS TÙY CHỈNH GIỜ / PHÚT / GIÂY (7 CỘT) */}
            <div className="util-cd-steppers-card">
              <div className="util-cd-presets-card__head">
                <h3 className="util-cd-presets-card__title">Tùy chỉnh thời lượng chính xác</h3>
                <span className="util-cd-presets-card__hint">Tối đa 99 giờ</span>
              </div>

              <div className="util-stepper-grid">
                <div className="util-stepper-box">
                  <label htmlFor="cd-input-hours" className="util-stepper-box__label">
                    Giờ
                  </label>
                  <div className="util-stepper-box__ctrl">
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Giảm giờ đếm ngược"
                      disabled={cdRunning}
                      onClick={() => handleCdInputChange("h", cdHours - 1)}
                    >
                      <i className="ui-ico ui-ico--minus" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      id="cd-input-hours"
                      className="util-stepper-box__input"
                      min={0}
                      max={99}
                      disabled={cdRunning}
                      value={cdHours}
                      onChange={(e) => handleCdInputChange("h", e.target.value)}
                    />
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Tăng giờ đếm ngược"
                      disabled={cdRunning}
                      onClick={() => handleCdInputChange("h", cdHours + 1)}
                    >
                      <i className="ui-ico ui-ico--plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="util-stepper-box">
                  <label htmlFor="cd-input-minutes" className="util-stepper-box__label">
                    Phút
                  </label>
                  <div className="util-stepper-box__ctrl">
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Giảm phút đếm ngược"
                      disabled={cdRunning}
                      onClick={() => handleCdInputChange("m", cdMinutes - 1)}
                    >
                      <i className="ui-ico ui-ico--minus" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      id="cd-input-minutes"
                      className="util-stepper-box__input"
                      min={0}
                      max={59}
                      disabled={cdRunning}
                      value={cdMinutes}
                      onChange={(e) => handleCdInputChange("m", e.target.value)}
                    />
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Tăng phút đếm ngược"
                      disabled={cdRunning}
                      onClick={() => handleCdInputChange("m", cdMinutes + 1)}
                    >
                      <i className="ui-ico ui-ico--plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="util-stepper-box">
                  <label htmlFor="cd-input-seconds" className="util-stepper-box__label">
                    Giây
                  </label>
                  <div className="util-stepper-box__ctrl">
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Giảm giây đếm ngược"
                      disabled={cdRunning}
                      onClick={() => handleCdInputChange("s", cdSeconds - 1)}
                    >
                      <i className="ui-ico ui-ico--minus" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      id="cd-input-seconds"
                      className="util-stepper-box__input"
                      min={0}
                      max={59}
                      disabled={cdRunning}
                      value={cdSeconds}
                      onChange={(e) => handleCdInputChange("s", e.target.value)}
                    />
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Tăng giây đếm ngược"
                      disabled={cdRunning}
                      onClick={() => handleCdInputChange("s", cdSeconds + 1)}
                    >
                      <i className="ui-ico ui-ico--plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* NHÃN PHIÊN & NHẠC CHUÔNG (5 CỘT) */}
            <div className="util-sound-bento util-cd-sound-card">
              <div className="util-field">
                <label htmlFor="cd-input-title" className="util-field__label">
                  Tên phiên đếm ngược
                </label>
                <input
                  type="text"
                  id="cd-input-title"
                  className="util-field__input"
                  placeholder="VD: Tập trung đọc sách, Nấu ăn, Thiền..."
                  value={cdTitle}
                  onChange={(e) => setCdTitle(e.target.value)}
                />
              </div>

              <div className="util-sound-bento__row">
                <div className="util-sound-bento__info">
                  <span className="util-field__label">Âm thanh báo hết giờ</span>
                  <div className="util-sound-bento__label-wrap">
                    <img
                      src={cdSoundIsCustom ? "/assets/icons/music.svg" : "/assets/icons/bell.svg"}
                      alt=""
                      aria-hidden="true"
                      id="cd-sound-icon"
                      className={`util-sound-bento__icon${testingSoundKey === "cd" ? " is-ringing" : ""}`}
                    />
                    <span className="util-sound-bento__name" id="cd-sound-file-label">
                      {cdSoundLabel}
                    </span>
                  </div>
                </div>

                <div className="util-sound-bento__actions">
                  <input
                    ref={cdAudioInputRef}
                    type="file"
                    id="cd-audio-file"
                    accept="audio/*"
                    hidden
                    onChange={handleCdAudioUpload}
                  />
                  <button
                    type="button"
                    className="btn util-btn util-btn--outline util-btn--sm util-btn--bell"
                    id="cd-test-sound-btn"
                    data-testing={String(testingSoundKey === "cd")}
                    onClick={() => handleToggleTestSound("cd")}
                  >
                    <img
                      src="/assets/icons/bell.svg"
                      alt=""
                      aria-hidden="true"
                      className="util-btn__icon"
                    />
                    <span>{testingSoundKey === "cd" && cdSoundIsCustom ? "Dừng nhạc" : "Nghe thử"}</span>
                  </button>
                  <button
                    type="button"
                    className="btn util-btn util-btn--secondary util-btn--sm"
                    id="cd-upload-sound-btn"
                    onClick={() => cdAudioInputRef.current?.click()}
                  >
                    <img
                      src="/assets/icons/upload-music.svg"
                      alt=""
                      aria-hidden="true"
                      className="util-btn__icon"
                    />
                    <span>Nhạc riêng</span>
                  </button>
                </div>
              </div>
            </div>

            {/* LỊCH SỬ PHIÊN HẸN GIỜ (12 CỘT) */}
            <div className="util-cd-history-card">
              <div className="util-cd-presets-card__head">
                <h3 className="util-cd-presets-card__title">Lịch sử phiên hẹn giờ gần đây</h3>
                <div className="util-cd-history-card__actions">
                  <span className="util-cd-presets-card__hint">Lưu cục bộ trên trình duyệt</span>
                  <button
                    type="button"
                    className="util-cd-history-card__clear"
                    id="cd-clear-history-btn"
                    hidden={!cdHistory.length}
                    onClick={() => {
                      setCdHistory([]);
                      saveStoredList(CD_HISTORY_STORAGE_KEY, []);
                    }}
                  >
                    Xóa lịch sử
                  </button>
                </div>
              </div>

              <div className="util-cd-history-grid" id="cd-history-body">
                {cdHistory.length === 0 ? (
                  <p className="util-data-table__empty">
                    Chưa có dữ liệu hẹn giờ. Nhấn <strong>Bắt đầu hẹn giờ</strong> để lưu phiên đầu tiên.
                  </p>
                ) : (
                  cdHistory.slice(0, 6).map((item) => (
                    <article key={item.idx} className="util-cd-history-tile">
                      <div className="util-cd-history-tile__info">
                        <strong>{item.title}</strong>
                        <small>
                          {item.duration} • Lúc {item.startedAt}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="util-cd-history-tile__replay"
                        disabled={cdRunning}
                        title={`Nạp lại mốc ${item.duration}`}
                        onClick={() => {
                          applyCountdownSeconds(item.seconds, item.title);
                          setCdEndAtLabel("Đã nạp lại mốc thời gian");
                        }}
                      >
                        <i className="util-ico util-ico--sm util-ico--rotate-ccw" aria-hidden="true" />
                        <span>Nạp lại</span>
                      </button>
                    </article>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== 1.3. ĐỒNG HỒ BÁO THỨC (ALARM) ==================== */}
      <div className="util-subpanel" data-subpanel="alarm" hidden={activeSub !== "alarm"}>
        <div className="util-card">
          <header className="util-card__head">
            <div>
              <h2 className="util-card__title">Đồng Hồ Báo Thức &amp; Nhắc Việc Trực Tuyến</h2>
              <p className="util-card__sub">
                Hỗ trợ nhiều lịch báo thức theo ngày trong tuần, nhạc chuông tùy chỉnh, báo lại 5 phút (Snooze) và chỉnh sửa 1 chạm
              </p>
            </div>
            <span className="util-card__tag" id="al-live-clock-pill" suppressHydrationWarning>
              {liveClockText}
            </span>
          </header>

          {/* BANNER KHI ĐANG ĐỔ CHUÔNG */}
          <div
            className="util-alarm-ring-banner"
            id="al-ringing-banner"
            role="alert"
            hidden={!ringingAlarmTitle}
          >
            <div className="util-alarm-ring-banner__left">
              <span className="util-alarm-ring-banner__bell" aria-hidden="true">
                <img
                  src="/assets/icons/bell.svg"
                  alt=""
                  className="util-alarm-ring-banner__bell-icon"
                />
              </span>
              <div className="util-alarm-ring-banner__info">
                <span className="util-alarm-ring-banner__tag">Đang đổ chuông báo thức!</span>
                <strong id="al-ringing-title">{ringingAlarmTitle}</strong>
              </div>
            </div>
            <div className="util-alarm-ring-banner__btns">
              <button
                type="button"
                className="btn util-btn util-btn--secondary"
                id="al-snooze-btn"
                onClick={handleSnoozeAlarm}
              >
                Báo lại sau 5 phút
              </button>
              <button
                type="button"
                className="btn util-btn util-btn--primary"
                id="al-stop-ring-btn"
                onClick={() => {
                  stopCurrentAudio();
                  setRingingAlarmTitle("");
                }}
              >
                Tắt chuông
              </button>
            </div>
          </div>

          {/* TẦNG TRÊN: HERO BÁO THỨC KẾ TIẾP (5 CỘT) + COMPOSER (7 CỘT) */}
          <div className="util-al-bento">
            <article
              className="util-al-hero"
              id="al-next-hero"
              data-empty={String(!nextAlarm)}
            >
              <div className="util-al-hero__top">
                <span className="util-al-hero__pill" id="al-active-count">
                  {activeAlarms.length} đang bật
                </span>
                <span className="util-al-hero__badge">Kế tiếp</span>
              </div>

              <div className="util-al-hero__body">
                <span className="util-al-hero__eyebrow">Báo thức gần nhất</span>
                <strong className="util-al-hero__time" id="al-next-time">
                  {nextAlarm ? `${pad(nextAlarm.hour)}:${pad(nextAlarm.minute)}` : "--:--"}
                </strong>
                <p className="util-al-hero__title" id="al-next-title">
                  {nextAlarm ? nextAlarm.title : "Chưa có báo thức nào đang bật"}
                </p>
              </div>

              <div className="util-al-hero__foot">
                <div className="util-al-hero__countdown">
                  <img
                    src="/assets/icons/bell.svg"
                    alt=""
                    aria-hidden="true"
                    className="util-al-hero__countdown-icon"
                  />
                  <span id="al-next-countdown">
                    {nextAlarm
                      ? `${formatRemainMinutes(nextAlarm.remainMin)} nữa đổ chuông`
                      : "Bật hoặc thêm báo thức ở bên phải"}
                  </span>
                </div>
              </div>

              <img
                src="/assets/icons/bell.svg"
                alt=""
                aria-hidden="true"
                className="util-al-hero__watermark"
              />
            </article>

            {/* COMPOSER THIẾT LẬP / SỬA BÁO THỨC */}
            <div
              ref={alComposerRef}
              className="util-al-composer"
              id="al-composer-box"
              data-editing={String(editingAlarmId !== null)}
            >
              <div className="util-al-composer__top">
                <div>
                  <span className="util-field__label" id="al-composer-mode-label">
                    {editingAlarmId !== null
                      ? `Đang sửa báo thức ${pad(alHour)}:${pad(alMinute)}`
                      : "Thiết lập giờ báo thức"}
                  </span>
                  <strong className="util-al-composer__preview" id="al-preview-time">
                    {`${pad(alHour)}:${pad(alMinute)}`}
                  </strong>
                </div>

                <div className="util-al-quick-chips" role="group" aria-label="Chọn nhanh giờ báo thức">
                  {ALARM_QUICK_CHIPS.map((timeStr) => {
                    const [qh, qm] = timeStr.split(":").map(Number);
                    const isMatch = alHour === qh && alMinute === qm;
                    return (
                      <button
                        key={timeStr}
                        type="button"
                        className={`util-al-quick-chip${isMatch ? " is-active" : ""}`}
                        data-al-quick={timeStr}
                        onClick={() => {
                          setAlHour(qh);
                          setAlMinute(qm);
                        }}
                      >
                        {timeStr}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="util-al-composer__time-row">
                <div className="util-stepper-box">
                  <label htmlFor="al-input-hour" className="util-stepper-box__label">
                    Giờ (00 – 23)
                  </label>
                  <div className="util-stepper-box__ctrl">
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Giảm giờ báo thức"
                      onClick={() => setAlHour((prev) => (prev + 23) % 24)}
                    >
                      <i className="ui-ico ui-ico--minus" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      id="al-input-hour"
                      className="util-stepper-box__input"
                      min={0}
                      max={23}
                      value={pad(alHour)}
                      onChange={(e) => {
                        const v = Math.floor(Number(e.target.value) || 0);
                        setAlHour(Math.min(23, Math.max(0, v)));
                      }}
                    />
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Tăng giờ báo thức"
                      onClick={() => setAlHour((prev) => (prev + 1) % 24)}
                    >
                      <i className="ui-ico ui-ico--plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <span className="util-al-composer__colon" aria-hidden="true">
                  :
                </span>

                <div className="util-stepper-box">
                  <label htmlFor="al-input-minute" className="util-stepper-box__label">
                    Phút (00 – 59)
                  </label>
                  <div className="util-stepper-box__ctrl">
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Giảm phút báo thức"
                      onClick={() => setAlMinute((prev) => (prev + 59) % 60)}
                    >
                      <i className="ui-ico ui-ico--minus" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      id="al-input-minute"
                      className="util-stepper-box__input"
                      min={0}
                      max={59}
                      value={pad(alMinute)}
                      onChange={(e) => {
                        const v = Math.floor(Number(e.target.value) || 0);
                        setAlMinute(Math.min(59, Math.max(0, v)));
                      }}
                    />
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Tăng phút báo thức"
                      onClick={() => setAlMinute((prev) => (prev + 1) % 60)}
                    >
                      <i className="ui-ico ui-ico--plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="util-form-grid util-form-grid--2cols">
                <div className="util-field">
                  <label htmlFor="al-input-title" className="util-field__label">
                    Nhãn nhắc nhở
                  </label>
                  <input
                    type="text"
                    id="al-input-title"
                    className="util-field__input"
                    placeholder="VD: Dậy sớm đọc sách, Họp giao ban..."
                    value={alTitle}
                    onChange={(e) => setAlTitle(e.target.value)}
                  />
                </div>

                <div className="util-field">
                  <span className="util-field__label">Chế độ lặp lại</span>
                  <BentoPicker
                    id="al-repeat-picker"
                    value={alRepeat}
                    onChange={(val) => setAlRepeat(String(val))}
                    options={REPEAT_PICKER_OPTIONS}
                    variant="list"
                    align="right"
                    headerTitle="Chọn chế độ lặp báo thức"
                    ariaLabel="Chọn chế độ lặp lại báo thức"
                  />
                </div>
              </div>

              <div className="util-al-composer__footer">
                <div className="util-al-composer__sound">
                  <div className="util-sound-bento__label-wrap">
                    <img
                      src={alSoundIsCustom ? "/assets/icons/music.svg" : "/assets/icons/bell.svg"}
                      alt=""
                      aria-hidden="true"
                      id="al-sound-icon"
                      className={`util-sound-bento__icon${testingSoundKey === "al" ? " is-ringing" : ""}`}
                    />
                    <span className="util-sound-bento__name" id="al-sound-file-label">
                      {alSoundLabel}
                    </span>
                  </div>

                  <div className="util-sound-bento__actions">
                    <input
                      ref={alAudioInputRef}
                      type="file"
                      id="al-audio-file"
                      accept="audio/*"
                      hidden
                      onChange={handleAlAudioUpload}
                    />
                    <button
                      type="button"
                      className="btn util-btn util-btn--outline util-btn--sm util-btn--bell"
                      id="al-test-sound-btn"
                      data-testing={String(testingSoundKey === "al")}
                      onClick={() => handleToggleTestSound("al")}
                    >
                      <img
                        src="/assets/icons/bell.svg"
                        alt=""
                        aria-hidden="true"
                        className="util-btn__icon"
                      />
                      <span>
                        {testingSoundKey === "al" && alSoundIsCustom ? "Dừng nhạc" : "Nghe thử"}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="btn util-btn util-btn--secondary util-btn--sm"
                      id="al-upload-sound-btn"
                      onClick={() => alAudioInputRef.current?.click()}
                    >
                      <img
                        src="/assets/icons/upload-music.svg"
                        alt=""
                        aria-hidden="true"
                        className="util-btn__icon"
                      />
                      <span>Nhạc riêng</span>
                    </button>
                  </div>
                </div>

                <div className="util-al-composer__submit-group">
                  <button
                    type="button"
                    className="btn util-btn util-btn--outline"
                    id="al-cancel-edit-btn"
                    hidden={editingAlarmId === null}
                    onClick={() => {
                      handleExitAlarmEdit();
                      showAlarmHint("Đã hủy chỉnh sửa báo thức.");
                    }}
                  >
                    Hủy sửa
                  </button>
                  <button
                    type="button"
                    className="btn util-btn util-btn--primary"
                    id="al-add-btn"
                    onClick={handleSaveAlarm}
                  >
                    <span>{editingAlarmId !== null ? "Cập nhật báo thức" : "+ Lưu báo thức"}</span>
                  </button>
                </div>
              </div>

              <p
                className="util-al-composer__hint"
                id="al-form-hint"
                role="status"
                aria-live="polite"
                hidden={!alHint}
              >
                {alHint}
              </p>
            </div>
          </div>

          {/* DANH SÁCH BÁO THỨC BENTO 12 CỘT */}
          <div className="util-al-deck">
            <div className="util-cd-presets-card__head">
              <h3 className="util-cd-presets-card__title">Danh sách báo thức của bạn</h3>
              <span className="util-cd-presets-card__hint" id="al-total-hint">
                {alarmsList.length
                  ? `${alarmsList.length} báo thức • Bấm giờ để sửa nhanh • Bấm chế độ lặp để đổi 1 chạm`
                  : "Chưa có báo thức"}
              </span>
            </div>

            <div className="util-alarms-bento" id="al-list-container">
              {sortedAlarms.length === 0 ? (
                <p className="util-data-table__empty">
                  Chưa có báo thức nào. Thiết lập giờ và nhấn <strong>+ Lưu báo thức</strong> ở trên.
                </p>
              ) : (
                sortedAlarms.map((a, idx) => {
                  const isNext = Boolean(nextAlarm && a.id === nextAlarm.id);
                  const isEditing = editingAlarmId === a.id;
                  const remainMin = getMinutesUntilAlarm(a, nowTick);
                  const period = getAlarmPeriodMeta(a.hour);
                  const timeStr = `${pad(a.hour)}:${pad(a.minute)}`;
                  const colSpan = alarmBentoSpans[idx] || 4;
                  const repeatLabel = a.repeat || "Hằng ngày";

                  return (
                    <article
                      key={a.id}
                      className={`util-alarm-item${a.enabled ? "" : " is-disabled"}`}
                      data-alarm-id={a.id}
                      data-is-next={String(isNext)}
                      data-editing={String(isEditing)}
                      data-bento-span={colSpan}
                      data-alarm-period={period.key}
                    >
                      <div className="util-alarm-item__head">
                        <span className="util-alarm-item__period">{period.label}</span>
                        {isNext ? <span className="util-alarm-item__next-tag">Sắp kêu</span> : null}
                      </div>

                      <div className="util-alarm-item__main">
                        <button
                          type="button"
                          className="util-alarm-item__edit-trigger"
                          aria-label={`Chỉnh sửa báo thức ${timeStr} - ${a.title}`}
                          title="Bấm để nạp lên khung phía trên chỉnh sửa"
                          onClick={() => handleEnterAlarmEdit(a)}
                        >
                          <strong className="util-alarm-item__time">{timeStr}</strong>
                          <span className="util-alarm-item__title">{a.title}</span>
                        </button>
                        <span className="util-alarm-item__remain">
                          {a.enabled ? formatRemainMinutes(remainMin) : "Đang tạm tắt"}
                        </span>
                      </div>

                      <footer className="util-alarm-item__foot">
                        <button
                          type="button"
                          className={`util-alarm-item__meta${spinningRepeatId === a.id ? " is-spinning" : ""}`}
                          aria-label={`Chế độ lặp: ${repeatLabel}. Bấm để đổi sang chế độ tiếp theo`}
                          title="Bấm để đổi nhanh chế độ lặp lại"
                          onClick={() => handleCycleAlarmRepeat(a.id)}
                        >
                          <img
                            src="/assets/icons/repeat.svg"
                            alt=""
                            aria-hidden="true"
                            className="util-alarm-item__meta-icon"
                          />
                          <span>{repeatLabel}</span>
                        </button>

                        <div className="util-alarm-item__right">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={a.enabled}
                            className={`util-alarm-item__toggle${a.enabled ? " is-on" : ""}`}
                            aria-label={`Bật hoặc tắt báo thức ${timeStr}`}
                            title={`Bật / Tắt báo thức ${timeStr}`}
                            onClick={() => handleToggleAlarm(a.id)}
                          />
                          <button
                            type="button"
                            className="util-alarm-item__del"
                            aria-label={`Xóa báo thức ${timeStr}`}
                            title="Xóa báo thức"
                            onClick={() => handleDeleteAlarm(a.id)}
                          >
                            <img
                              src="/assets/icons/trash.svg"
                              alt=""
                              aria-hidden="true"
                              className="util-alarm-item__del-icon"
                            />
                          </button>
                        </div>
                      </footer>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ClockPanel;
