import { create } from "zustand";

export type Coords = { lat: number; lng: number };

/** 현재 위치를 확인하지 못했을 때 사용자에게 보여주는 안내 */
export const LOCATION_FAILED_MESSAGE = "현재 위치를 확인하지 못했어요. 지역을 직접 선택해주세요.";

type State = {
  /** 브라우저가 실제로 위치를 돌려줬을 때만 true. 실패·거부·미지원은 false */
  granted: boolean | null;
  requested: boolean;
  pending: boolean;
  /** 브라우저 Geolocation이 돌려준 실제 현재 위치. 기본 좌표로 대체하지 않는다 */
  coords: Coords | null;
  /** 브라우저 Geolocation으로 현재 위치를 요청한다. 위치를 받았는지 여부를 반환 */
  request: (opts?: { silent?: boolean }) => Promise<boolean>;
  setGranted: (v: boolean) => void;
};

export const useLocation = create<State>((set, get) => ({
  granted: false,
  requested: false,
  pending: false,
  coords: null,
  setGranted: (v) => set({ granted: v, requested: true }),

  request: async () => {
    if (get().pending) return get().granted === true;

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      set({ requested: true, granted: false, pending: false, coords: null });
      return false;
    }

    set({ pending: true });
    return new Promise<boolean>((resolve) => {
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            set({
              granted: true,
              requested: true,
              pending: false,
              coords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
            });
            resolve(true);
          },
          () => {
            set({ granted: false, requested: true, pending: false, coords: null });
            resolve(false);
          },
          { timeout: 10000, maximumAge: 5 * 60 * 1000 },
        );
      } catch {
        // iframe 권한 정책 등으로 호출 자체가 막힌 경우
        set({ granted: false, requested: true, pending: false, coords: null });
        resolve(false);
      }
    });
  },
}));
