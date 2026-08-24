"use client";

import React, { useState, useEffect, useRef } from "react";

// Web Speech API の型拡張
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

// 8色のカラーパレット設定
const COLOR_PALETTE = [
  { name: "くろ", value: "#1e293b" },
  { name: "あか", value: "#ef4444" },
  { name: "あお", value: "#2563eb" },
  { name: "だいだい", value: "#f97316" },
  { name: "ももいろ", value: "#ec4899" },
  { name: "クリーム", value: "#facc15" },
  { name: "きみどり", value: "#84cc16" },
  { name: "みずいろ", value: "#38bdf8" },
];

// 教科リスト
const SUBJECTS = [
  "国語",
  "算数",
  "理科",
  "社会",
  "図工",
  "音楽",
  "体育",
  "総合",
  "英語",
  "道徳",
  "その他",
];

// 小学生向け 自己評価スタンプ
const STAMPS = [
  "⭐ 理解度：★★★（ばっちり！）",
  "⭐ 理解度：★★☆（だいたいわかった）",
  "⭐ 理解度：★☆☆（もうちょっと）",
  "💪 できた！",
  "🔥 がんばった！",
];

export default function Home() {
  // --- 基本ステート ---
  const [date, setDate] = useState<string>(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  });
  const [subject, setSubject] = useState<string>("国語");
  const [stamp, setStamp] = useState<string>(STAMPS[0]);
  const [gasUrl, setGasUrl] = useState<string>(""); // GAS Web App URL
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitMessage, setSubmitMessage] = useState<string>("");

  // --- ① 音声入力・読み上げのステート ---
  const [text, setText] = useState<string>("");
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const recognitionRef = useRef<any>(null);

  // --- ② 手書き入力 & Undo のステート ---
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [penColor, setPenColor] = useState<string>("#1e293b");
  const [isEraser, setIsEraser] = useState<boolean>(false);
  const [history, setHistory] = useState<ImageData[]>([]);

  // 初回ロード（ローカルストレージからの復元）
  useEffect(() => {
    const savedDate = localStorage.getItem("note_date");
    const savedSubject = localStorage.getItem("note_subject");
    const savedText = localStorage.getItem("note_text");
    const savedStamp = localStorage.getItem("note_stamp");
    const savedGasUrl = localStorage.getItem("note_gas_url");

    if (savedDate) setDate(savedDate);
    if (savedSubject) setSubject(savedSubject);
    if (savedText) setText(savedText);
    if (savedStamp) setStamp(savedStamp);
    if (savedGasUrl) setGasUrl(savedGasUrl);

    // 音声認識の設定
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = "ja-JP";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event: any) => {
        let currentTranscript = "";
        for (let i = 0; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setText(currentTranscript);
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
    }

    // キャンバス初期化
    const canvas = canvasRef.current;
    if (canvas) {
      const preventTouchScroll = (e: TouchEvent) => {
        if (e.touches.length === 1) e.preventDefault();
      };

      canvas.addEventListener("touchstart", preventTouchScroll, { passive: false });
      canvas.addEventListener("touchmove", preventTouchScroll, { passive: false });

      const scale = window.devicePixelRatio || 1;
      canvas.width = canvas.offsetWidth * scale;
      canvas.height = canvas.offsetHeight * scale;

      const context = canvas.getContext("2d");
      if (context) {
        context.scale(scale, scale);
        context.lineCap = "round";
        context.lineJoin = "round";
        contextRef.current = context;

        const savedCanvasData = localStorage.getItem("note_canvas");
        if (savedCanvasData) {
          const img = new Image();
          img.onload = () => {
            context.drawImage(img, 0, 0, canvas.offsetWidth, canvas.offsetHeight);
            saveCanvasState(context, canvas);
          };
          img.src = savedCanvasData;
        } else {
          saveCanvasState(context, canvas);
        }
      }

      return () => {
        canvas.removeEventListener("touchstart", preventTouchScroll);
        canvas.removeEventListener("touchmove", preventTouchScroll);
      };
    }
  }, []);

  // 自動保存処理
  useEffect(() => {
    localStorage.setItem("note_date", date);
    localStorage.setItem("note_subject", subject);
    localStorage.setItem("note_text", text);
    localStorage.setItem("note_stamp", stamp);
    localStorage.setItem("note_gas_url", gasUrl);
  }, [date, subject, text, stamp, gasUrl]);

  // Undo用キャンバス状態保存
  const saveCanvasState = (
    ctx: CanvasRenderingContext2D = contextRef.current!,
    canvas: HTMLCanvasElement = canvasRef.current!
  ) => {
    if (!ctx || !canvas) return;
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setHistory((prev) => [...prev.slice(-15), imageData]);
    localStorage.setItem("note_canvas", canvas.toDataURL());
  };

  // Undo 実行
  const handleUndo = () => {
    if (history.length <= 1 || !contextRef.current || !canvasRef.current) return;
    const newHistory = [...history];
    newHistory.pop();
    const previousState = newHistory[newHistory.length - 1];

    contextRef.current.putImageData(previousState, 0, 0);
    setHistory(newHistory);
    localStorage.setItem("note_canvas", canvasRef.current.toDataURL());
  };

  // 音声入力 On/Off
  const toggleListening = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        stopSpeaking();
        recognitionRef.current.start();
        setIsListening(true);
      } catch (e) {
        console.error(e);
      }
    }
  };

  // 音声読み上げ
  const speakText = () => {
    if (!text) return;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "ja-JP";
      utterance.rate = 1.0;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  const stopSpeaking = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  // 手書き座標計算
  const getCanvasCoords = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = "touches" in e ? e.touches[0].clientX - rect.left : e.nativeEvent.offsetX;
    const y = "touches" in e ? e.touches[0].clientY - rect.top : e.nativeEvent.offsetY;
    return { x, y };
  };

  // 描画開始
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!contextRef.current) return;
    const { x, y } = getCanvasCoords(e);
    contextRef.current.beginPath();
    contextRef.current.moveTo(x, y);

    if (isEraser) {
      contextRef.current.strokeStyle = "#ffffff";
      contextRef.current.lineWidth = 24;
    } else {
      contextRef.current.strokeStyle = penColor;
      contextRef.current.lineWidth = 5;
    }

    setIsDrawing(true);
  };

  // 描画中
  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !contextRef.current) return;
    const { x, y } = getCanvasCoords(e);
    contextRef.current.lineTo(x, y);
    contextRef.current.stroke();
  };

  // 描画終了
  const stopDrawing = () => {
    if (!isDrawing || !contextRef.current) return;
    contextRef.current.closePath();
    setIsDrawing(false);
    saveCanvasState();
  };

  // キャンバス消去
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = contextRef.current;
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      saveCanvasState();
    }
  };

  // 統合画像のBase64データ生成
  const generateFullNoteImageBase64 = (): string => {
    const sourceCanvas = canvasRef.current;
    if (!sourceCanvas) return "";

    const exportCanvas = document.createElement("canvas");
    const exportCtx = exportCanvas.getContext("2d");
    if (!exportCtx) return "";

    const width = 800;
    const height = 1180;
    exportCanvas.width = width;
    exportCanvas.height = height;

    exportCtx.fillStyle = "#f0f9ff";
    exportCtx.fillRect(0, 0, width, height);

    exportCtx.fillStyle = "#0284c7";
    exportCtx.fillRect(0, 0, width, 90);

    exportCtx.fillStyle = "#ffffff";
    exportCtx.font = "bold 32px sans-serif";
    exportCtx.textAlign = "center";
    exportCtx.fillText("🗣️ 話す ＆ 手書き ノート", width / 2, 56);

    exportCtx.fillStyle = "#e0f2fe";
    exportCtx.fillRect(0, 90, width, 60);

    const [y, m, d] = date.split("-");
    const formattedDate = `${y}年${Number(m)}月${Number(d)}日`;

    exportCtx.fillStyle = "#0369a1";
    exportCtx.font = "bold 16px sans-serif";
    const margin = 40;

    exportCtx.textAlign = "left";
    exportCtx.fillText(`📅 日付: ${formattedDate}`, margin, 126);
    exportCtx.fillText(`📚 教科: ${subject}`, margin + 210, 126);

    exportCtx.textAlign = "right";
    exportCtx.fillText(`${stamp}`, width - margin, 126);

    const boxWidth = width - margin * 2;
    const textY = 170;
    const textHeight = 180;

    exportCtx.fillStyle = "#ffffff";
    exportCtx.fillRect(margin, textY, boxWidth, textHeight);
    exportCtx.strokeStyle = "#38bdf8";
    exportCtx.lineWidth = 4;
    exportCtx.strokeRect(margin, textY, boxWidth, textHeight);

    exportCtx.fillStyle = "#0369a1";
    exportCtx.font = "bold 20px sans-serif";
    exportCtx.textAlign = "left";
    exportCtx.fillText("🎙️ 話した言葉：", margin + 20, textY + 38);

    exportCtx.fillStyle = text ? "#1e293b" : "#94a3b8";
    exportCtx.font = "20px sans-serif";
    const displayText = text || "（話した言葉はありません）";

    const maxLineWidth = boxWidth - 40;
    let line = "";
    let currentY = textY + 75;

    for (let i = 0; i < displayText.length; i++) {
      const testLine = line + displayText[i];
      const metrics = exportCtx.measureText(testLine);
      if (metrics.width > maxLineWidth && i > 0) {
        exportCtx.fillText(line, margin + 20, currentY);
        line = displayText[i];
        currentY += 32;
        if (currentY > textY + textHeight - 20) break;
      } else {
        line = testLine;
      }
    }
    if (currentY <= textY + textHeight - 20) {
      exportCtx.fillText(line, margin + 20, currentY);
    }

    const canvasY = 370;
    const canvasHeight = 770;

    exportCtx.fillStyle = "#ffffff";
    exportCtx.fillRect(margin, canvasY, boxWidth, canvasHeight);
    exportCtx.strokeStyle = "#34d399";
    exportCtx.lineWidth = 4;
    exportCtx.strokeRect(margin, canvasY, boxWidth, canvasHeight);

    exportCtx.drawImage(sourceCanvas, margin, canvasY, boxWidth, canvasHeight);

    return exportCanvas.toDataURL("image/png");
  };

  // 📊 Google スプレッドシートへ送信
  const sendToSpreadsheet = async () => {
    if (!gasUrl) {
      alert("「スプレッドシート連携設定」にGASのウェブアプリURLを入力してください。");
      return;
    }

    setIsSubmitting(true);
    setSubmitMessage("");

    try {
      const imageBase64 = generateFullNoteImageBase64();
      const payload = {
        date,
        subject,
        text: text || "（なし）",
        stamp,
        imageBase64,
      };

      await fetch(gasUrl, {
        method: "POST",
        mode: "no-cors", // GAS連携時のCORS回避
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      setSubmitMessage("✅ スプレッドシートに提出できました！");
    } catch (error) {
      console.error(error);
      setSubmitMessage("❌ 送信に失敗しました。URLを確認してください。");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 🖼️ 画像ダウンロード（予備用）
  const downloadNoteImage = () => {
    const base64 = generateFullNoteImageBase64();
    if (!base64) return;
    const link = document.createElement("a");
    link.download = `ノート_${subject}_${date}.png`;
    link.href = base64;
    link.click();
  };

  return (
    <main className="min-h-screen bg-sky-50 p-6 flex flex-col items-center gap-6 select-none touch-pan-y">
      {/* ヘッダー */}
      <header className="w-full max-w-3xl text-center">
        <h1 className="text-4xl font-bold text-sky-800">
          🗣️ 話す ＆ 手書き ノート
        </h1>
      </header>

      {/* ⚙️ GAS Web App URL 設定エリア */}
      <div className="w-full max-w-3xl bg-slate-100 rounded-2xl p-4 border-2 border-slate-300 text-sm flex flex-col gap-2">
        <label className="font-bold text-slate-700 flex items-center gap-1">
          <span>⚙️</span> スプレッドシート連携設定（初回のみURLを入力）
        </label>
        <input
          type="text"
          placeholder="https://script.google.com/macros/s/.../exec"
          value={gasUrl}
          onChange={(e) => setGasUrl(e.target.value)}
          className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-800 focus:outline-none"
        />
      </div>

      {/* 日付・教科・自己評価 設定エリア */}
      <div className="w-full max-w-3xl bg-white rounded-3xl p-5 shadow-xl border-4 border-indigo-200 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-indigo-900 text-lg">📅 日付:</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-1.5 bg-indigo-50 border-2 border-indigo-200 rounded-xl font-bold text-indigo-900 focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold text-indigo-900 text-sm">⭐ じぶんの評価:</span>
            <select
              value={stamp}
              onChange={(e) => setStamp(e.target.value)}
              className="px-3 py-1.5 bg-amber-100 border-2 border-amber-300 rounded-xl font-bold text-amber-900 focus:outline-none cursor-pointer"
            >
              {STAMPS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-indigo-900 text-lg mr-1">📚 教科:</span>
          {SUBJECTS.map((subj) => (
            <button
              key={subj}
              onClick={() => setSubject(subj)}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-sm transition-all active:scale-95 ${
                subject === subj
                  ? "bg-indigo-600 text-white shadow-md scale-105 ring-2 ring-indigo-300"
                  : "bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
              }`}
            >
              {subj}
            </button>
          ))}
        </div>
      </div>

      {/* ① 声で文字入力 */}
      <div className="w-full max-w-3xl bg-white rounded-3xl p-6 shadow-xl border-4 border-sky-200 flex flex-col gap-4">
        <h2 className="text-2xl font-bold text-sky-900 flex items-center gap-2">
          <span>🎙️</span> ① 話す（文字入力）
        </h2>

        <div className="flex justify-center my-1">
          <button
            onClick={toggleListening}
            className={`w-32 h-32 rounded-full font-bold text-lg flex flex-col items-center justify-center transition-all shadow-lg ${
              isListening
                ? "bg-red-500 text-white animate-pulse scale-105"
                : "bg-sky-500 hover:bg-sky-600 text-white active:scale-95"
            }`}
          >
            <span className="text-3xl mb-1">{isListening ? "🎙️" : "🎤"}</span>
            <span>{isListening ? "聞いています" : "話す"}</span>
          </button>
        </div>

        <div className="min-h-[90px] p-4 text-xl font-medium bg-sky-50 border-2 border-sky-300 rounded-2xl break-words text-gray-800">
          {text || <span className="text-gray-400 italic">ここに話した言葉が出るよ...</span>}
        </div>

        <div className="flex justify-between items-center gap-2">
          <button
            onClick={isSpeaking ? stopSpeaking : speakText}
            disabled={!text}
            className={`px-4 py-2 font-bold rounded-xl transition text-sm flex items-center gap-2 ${
              !text
                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                : isSpeaking
                ? "bg-amber-500 hover:bg-amber-600 text-white animate-pulse shadow-md"
                : "bg-sky-500 hover:bg-sky-600 text-white active:scale-95 shadow"
            }`}
          >
            <span>{isSpeaking ? "⏹️ 止める" : "🔊 聞く（確認）"}</span>
          </button>

          <button
            onClick={() => {
              stopSpeaking();
              setText("");
            }}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl active:scale-95 transition text-sm"
          >
            🗑️ 文字を消す
          </button>
        </div>
      </div>

      {/* ② 手書き入力 */}
      <div className="w-full max-w-3xl bg-white rounded-3xl p-6 shadow-xl border-4 border-emerald-200 flex flex-col gap-4">
        <h2 className="text-2xl font-bold text-emerald-900 flex items-center gap-2">
          <span>✍️</span> ② 手書き入力（フリー描画）
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4 bg-emerald-50 p-4 rounded-2xl border-2 border-emerald-100">
          <div className="flex flex-col gap-1">
            <span className="font-bold text-emerald-800 text-xs">ペンの色：</span>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PALETTE.map((color) => (
                <button
                  key={color.value}
                  title={color.name}
                  onClick={() => {
                    setPenColor(color.value);
                    setIsEraser(false);
                  }}
                  style={{ backgroundColor: color.value }}
                  className={`w-9 h-9 rounded-full border-2 border-white shadow-md transition-all active:scale-95 ${
                    !isEraser && penColor === color.value
                      ? "ring-4 ring-emerald-500 scale-110 z-10"
                      : "hover:scale-105 opacity-90"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-end gap-2">
            <button
              onClick={() => setIsEraser(false)}
              className={`px-3 py-2 font-bold text-sm rounded-xl shadow transition ${
                !isEraser
                  ? "bg-emerald-500 text-white ring-2 ring-emerald-300"
                  : "bg-white text-emerald-800 hover:bg-emerald-100"
              }`}
            >
              ✏️ ペン
            </button>
            <button
              onClick={() => setIsEraser(true)}
              className={`px-3 py-2 font-bold text-sm rounded-xl shadow transition ${
                isEraser
                  ? "bg-amber-500 text-white ring-2 ring-amber-300"
                  : "bg-white text-amber-800 hover:bg-amber-100"
              }`}
            >
              🧹 消しゴム
            </button>
            <button
              onClick={handleUndo}
              disabled={history.length <= 1}
              className={`px-3 py-2 font-bold text-sm rounded-xl shadow transition ${
                history.length <= 1
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                  : "bg-indigo-500 hover:bg-indigo-600 text-white active:scale-95"
              }`}
            >
              ↩️ 元に戻す
            </button>
          </div>
        </div>

        <div className="relative border-4 border-dashed border-emerald-200 rounded-2xl bg-white aspect-[16/9] overflow-hidden touch-none">
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
          />
        </div>

        <div className="flex justify-end">
          <button
            onClick={clearCanvas}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded-xl active:scale-95 transition text-sm"
          >
            🗑️ 全部消す
          </button>
        </div>
      </div>

      {/* ③ スプレッドシート送信＆画像保存エリア */}
      <div className="w-full max-w-3xl bg-gradient-to-r from-emerald-500 to-teal-600 rounded-3xl p-6 shadow-xl text-white flex flex-col items-center gap-4 text-center">
        <h2 className="text-2xl font-bold">📊 ノートをスプレッドシートに提出しよう！</h2>
        <p className="text-emerald-50 text-sm">
          「提出する」を押すと、Googleスプレッドシートにデータと画像リンクが登録されるよ！
        </p>

        <div className="flex flex-wrap justify-center gap-4">
          {/* 📊 送信ボタン */}
          <button
            onClick={sendToSpreadsheet}
            disabled={isSubmitting}
            className={`px-8 py-4 bg-white text-emerald-700 font-bold text-2xl rounded-2xl shadow-2xl transition flex items-center gap-2 border-4 border-emerald-200 ${
              isSubmitting ? "opacity-50 cursor-wait" : "hover:bg-emerald-50 active:scale-95"
            }`}
          >
            <span>{isSubmitting ? "⏳ 送信中..." : "🚀 ノートを提出する"}</span>
          </button>

          {/* 🖼️ ダウンロード（予備） */}
          <button
            onClick={downloadNoteImage}
            className="px-4 py-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm rounded-2xl transition flex items-center gap-1 opacity-90"
          >
            <span>🖼️ 画像でダウンロード</span>
          </button>
        </div>

        {/* 状態メッセージ */}
        {submitMessage && (
          <div className="mt-2 text-lg font-bold bg-white/20 px-4 py-2 rounded-xl backdrop-blur">
            {submitMessage}
          </div>
        )}
      </div>
    </main>
  );
}
