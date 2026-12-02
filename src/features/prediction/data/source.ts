/**
 * 활성 데이터 소스. 지금은 SQL v3를 정적으로 변환한 로컬 JSON(public/data/tilda-v3.json)을
 * 브라우저에서 한 번 읽어 저장소를 만든다. TYMICT 서버 연동 시 이 파일의 load만 교체한다.
 */
import { useEffect } from "react";
import { create } from "zustand";
import { EMPTY_DATASET } from "./contract";
import { normalizeDataset } from "./normalize";
import { createRepository, type PredictionRepository } from "./repository";

export const TILDA_DATA_URL = "/data/tilda-v3.json";

let current: PredictionRepository = createRepository(EMPTY_DATASET);

/**
 * 화면용 overlay (시연 경로 전용). 원본 저장소·JSON은 바꾸지 않고 조회 결과만 감싼다.
 * null이면 원본 저장소를 그대로 쓴다.
 */
type Overlay = (repo: PredictionRepository) => PredictionRepository;
let overlay: Overlay | null = null;
let overlaid: PredictionRepository | null = null;

function active(): PredictionRepository {
  if (!overlay) return current;
  return (overlaid ??= overlay(current));
}

/** 항상 최신 저장소를 가리키는 프록시 (동기 API 유지) */
export const repository = new Proxy({} as PredictionRepository, {
  get: (_t, key) => (active() as unknown as Record<string | symbol, unknown>)[key],
});

type Status = "idle" | "loading" | "ready" | "error";
export const useTildaStatus = create<{ status: Status; version: number }>(() => ({ status: "idle", version: 0 }));

/** overlay 교체 후 화면이 다시 계산되도록 데이터 버전을 올린다 */
export function setRepositoryOverlay(next: Overlay | null) {
  if (overlay === next) return;
  overlay = next;
  overlaid = null;
  useTildaStatus.setState((s) => ({ version: s.version + 1 }));
}

const readyCallbacks: Array<() => void> = [];
export function onTildaReady(cb: () => void) {
  if (useTildaStatus.getState().status === "ready") cb();
  else readyCallbacks.push(cb);
}

let inflight: Promise<void> | null = null;
export function loadTilda(force = false): Promise<void> {
  if (inflight && !force) return inflight;
  useTildaStatus.setState({ status: "loading" });
  inflight = fetch(TILDA_DATA_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((raw) => {
      current = createRepository(normalizeDataset(raw));
      overlaid = null;
      useTildaStatus.setState((s) => ({ status: "ready", version: s.version + 1 }));
      readyCallbacks.splice(0).forEach((cb) => cb());
    })
    .catch((e) => {
      console.error("[tilda] 데이터 조회 실패", e);
      inflight = null;
      useTildaStatus.setState({ status: "error" });
    });
  return inflight;
}

/** 컴포넌트에서 데이터 상태를 구독하고(필요 시) 조회를 시작한다 */
export function useTildaData() {
  const { status, version } = useTildaStatus();
  useEffect(() => {
    if (useTildaStatus.getState().status === "idle") void loadTilda();
  }, []);
  return { status, version, retry: () => loadTilda(true) };
}
