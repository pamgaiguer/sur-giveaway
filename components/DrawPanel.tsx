import { curateParticipant } from "@/lib/giveaway/curation";
import { randomDraw } from "@/lib/giveaway/draw";
import type { DrawResult, Participant } from "@/lib/giveaway/types";
import {
  LoaderCircle,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trophy,
} from "lucide-react";
import { useEffect, useState } from "react";
export function DrawPanel({
  participants,
  onLock,
  onDrawn,
}: {
  participants: Participant[];
  onLock: (locked: boolean) => void;
  onDrawn: (usernames: string[]) => void;
}) {
  const [result, setResult] = useState<DrawResult | null>(null);
  const [pending, setPending] = useState<DrawResult | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const drawPool = participants;
  const eligible = drawPool.filter((p) => p.eligible);
  const busy = !!pending;
  useEffect(() => {
    if (!pending) return;
    const timeout = setTimeout(() => {
      setResult(pending);
      setPending(null);
    }, 1600);
    return () => {
      clearTimeout(timeout);
    };
  }, [pending]);
  function reveal(next: DrawResult) {
    onLock(true);
    setError("");
    setResult(null);
    setPending(next);
    requestAnimationFrame(() => {
      document.querySelector(".draw-stage")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }
  return (
    <section className={`card draw-card${busy || result ? " draw-presentation" : ""}`}>
      <div className="section-heading">
        <span className="step">03</span>
        <div>
          <h2>Hora do sorteio</h2>
          <p>Expectativa lá em cima. Chances em dia.</p>
        </div>
        <Trophy className="section-icon" />
      </div>
      <p className="hint draw-summary">
        Aleatoriedade com Web Crypto
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <details className="advanced">
        <summary>
          <SlidersHorizontal size={16} /> Configurações avançadas
        </summary>
        <h3>Modo Curadoria</h3>
        <input
          aria-label="Pesquisar participante para curadoria"
          placeholder="Pesquisar participante para selecionar…"
          value={search}
          disabled={busy || !!result}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <div className="curation-options">
            {participants
              .filter((p) =>
                p.username.includes(search.toLowerCase().replace(/^@/, "")),
              )
              .slice(0, 10)
              .map((p) => (
                <button
                  key={p.username}
                  disabled={busy || !!result}
                  onClick={() => reveal(curateParticipant(p))}
                >
                  Selecionar @{p.username || "indisponível"}{" "}
                  <span className="badge">CURADORIA</span>
                </button>
              ))}
          </div>
        )}
      </details>
      <div className="draw-stage">
      {!pending && !result && (
        <button
          className="primary draw-button"
          disabled={!eligible.length}
          onClick={() => {
            try {
              reveal(randomDraw(drawPool, 1, 0));
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <Shuffle size={28} /> SORTEAR 🤘
        </button>
      )}
      {pending && (
        <div className="reveal" role="status">
          <span className="badge">
            {pending.mode === "curation" ? "SORTEANDO..." : "SORTEANDO"}
          </span>
          <LoaderCircle className="spin draw-loader" aria-hidden="true" />
          <p>Preparando o resultado…</p>
        </div>
      )}
      {result && (
        <div className="reveal" aria-live="polite">
          {result.mode === "random" && (
            <span className="badge">SORTEIO — RESULTADO FINAL</span>
          )}
          {result.winners.map((w) => (
            <div key={w.username}>
              <p className="eyebrow">
                {result.mode === "random" ? "🏆 VENCEDOR" : "🏆 VENCEDOR(A)"}
              </p>
              <h2>@{w.username || "indisponível"}</h2>
            </div>
          ))}
          <small>{new Date(result.createdAt).toLocaleString("pt-BR")}</small>
          <div className="result-actions">
            <button
              onClick={() => {
                onDrawn(result.winners.map((w) => w.username));
                setResult(null);
                onLock(false);
              }}
            >
              <RotateCcw size={15} /> Novo sorteio
            </button>
          </div>
        </div>
      )}
      </div>
    </section>
  );
}
