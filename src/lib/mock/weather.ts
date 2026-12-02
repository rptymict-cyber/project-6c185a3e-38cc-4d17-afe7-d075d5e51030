type CauseStep = { icon: string; t: string; sm: string; risk?: boolean };

export type HourlyWeather = {
  time: string;
  icon: string;
  temp: number;
  pop: number;
};

export type DailyWeather = {
  dayLabel: string;
  date: string;
  icon: string;
  condition: string;
  pop: number;
  min: number;
  max: number;
  tone?: "today" | "sat" | "sun";
};

export type WeatherMetrics = {
  pop: number;
  humidity: number;
  windMs: number;
  uvLabel: string;
};

type Weather = {
  region: string;
  regionFull: string;
  current: { icon: string; temp: number; desc: string };
  tip: string;
  today: { dateLabel: string; high: number; low: number };
  metrics: WeatherMetrics;
  hourly: HourlyWeather[];
  daily: DailyWeather[];
  advisory: string;
  forecast: { label: string; icon: string; temp: number }[];
  cause: { steps: CauseStep[]; result: string };
  /** 틸다 날씨 API 교체 대상: 예측 근거 배지용 값 (문구는 UI에서 생성) */
  forecastBadges?: ForecastBadges;
  /** 틸다 날씨 API 교체 대상: 기상 특보 */
  alert: WeatherAlert | null;
};

export type WeatherAlert = {
  kind: "typhoon" | "heavyRain" | "strongWind" | "heatwave" | "coldWave" | "heavySnow";
  level: "advisory" | "warning";
  region: string;
  issuedAt: string; // ISO 발효 시각
  count?: number; // 동시 발효 건수
};

const ALERT_KIND_LABEL: Record<WeatherAlert["kind"], string> = {
  typhoon: "태풍",
  heavyRain: "호우",
  strongWind: "강풍",
  heatwave: "폭염",
  coldWave: "한파",
  heavySnow: "대설",
};

/** 특보 라벨 (홈·상세 공용). 예: "태풍 주의" */
export function getAlertLabel(a: WeatherAlert): string {
  return `${ALERT_KIND_LABEL[a.kind]} ${a.level === "warning" ? "경보" : "주의"}`;
}

export type ForecastBadges = {
  rain: { daysAhead: number } | null; // 강수 예보 (없으면 null)
};

// 틸다 날씨 API 교체 대상
export const MOCK_WEATHER: Weather = {
  region: "공주시 우성면",
  regionFull: "충남 공주시 우성면",
  current: { icon: "☁️", temp: 28, desc: "대체로 흐림" },
  tip: "주말 비",
  today: { dateLabel: "2026년 10월 14일 수요일", high: 28, low: 19 },
  metrics: { pop: 60, humidity: 72, windMs: 2.1, uvLabel: "보통" },
  hourly: [
    { time: "09시", icon: "⛅", temp: 24, pop: 10 },
    { time: "12시", icon: "⛅", temp: 28, pop: 20 },
    { time: "15시", icon: "🌧️", temp: 31, pop: 60 },
    { time: "18시", icon: "🌧️", temp: 27, pop: 60 },
    { time: "21시", icon: "☁️", temp: 25, pop: 30 },
  ],
  daily: [
    { dayLabel: "오늘", date: "10/14 (수)", icon: "☁️", condition: "대체로 흐림", pop: 30, min: 19, max: 28, tone: "today" },
    { dayLabel: "내일", date: "10/15 (목)", icon: "⛅", condition: "구름 조금", pop: 20, min: 18, max: 27 },
    { dayLabel: "금요일", date: "10/16 (금)", icon: "☁️", condition: "흐림", pop: 40, min: 18, max: 25 },
    { dayLabel: "토요일", date: "10/17 (토)", icon: "🌧️", condition: "비", pop: 70, min: 17, max: 24, tone: "sat" },
    { dayLabel: "일요일", date: "10/18 (일)", icon: "🌧️", condition: "비", pop: 60, min: 15, max: 22, tone: "sun" },
    { dayLabel: "월요일", date: "10/19 (월)", icon: "☀️", condition: "맑음", pop: 10, min: 13, max: 21 },
    { dayLabel: "화요일", date: "10/20 (화)", icon: "☀️", condition: "맑음", pop: 10, min: 12, max: 22 },
    { dayLabel: "수요일", date: "10/21 (수)", icon: "☀️", condition: "맑음", pop: 10, min: 12, max: 23 },
    { dayLabel: "목요일", date: "10/22 (목)", icon: "⛅", condition: "구름 조금", pop: 20, min: 13, max: 23 },
    { dayLabel: "금요일", date: "10/23 (금)", icon: "☁️", condition: "흐림", pop: 40, min: 14, max: 22 },
  ],
  advisory: "주말 강수 가능성이 있어 출하 및 야외 작업 계획 시 날씨를 확인하세요.",
  forecast: [
    { label: "내일", icon: "🌧️", temp: 24 },
    { label: "모레", icon: "🌧️", temp: 22 },
    { label: "글피", icon: "⛅", temp: 26 },
  ],
  cause: {
    steps: [
      { icon: "🌧️", t: "강수", sm: "20~35mm" },
      { icon: "🍎", t: "수확 지연", sm: "작업 차질" },
      { icon: "📦", t: "반입 감소", sm: "공급 ↓", risk: true },
    ],
    result: "가격 상승 요인",
  },
  // 틸다 날씨 API 교체 대상
  forecastBadges: { rain: { daysAhead: 3 } },
  // 틸다 날씨 API 교체 대상
  alert: { kind: "typhoon", level: "advisory", region: "서울", issuedAt: "2026-10-14T09:00:00", count: 1 },
};

/** 위치 권한이 없을 때 보여줄 기본 지역(서울) 날씨 */
export const DEFAULT_REGION_WEATHER: Weather = {
  ...MOCK_WEATHER,
  region: "서울",
  regionFull: "서울특별시",
};

/* -------------------------------------------------------------------------
 * 지역 선택용 목록 (틸다 날씨 API 교체 대상)
 * ---------------------------------------------------------------------- */

export type WeatherRegion = { id: string; name: string; fullName: string };

/** 시/도 17개 (지역 선택 기본 목록) */
export const WEATHER_PROVINCES: WeatherRegion[] = [
  { id: "seoul", name: "서울", fullName: "서울특별시" },
  { id: "busan", name: "부산", fullName: "부산광역시" },
  { id: "daegu", name: "대구", fullName: "대구광역시" },
  { id: "incheon", name: "인천", fullName: "인천광역시" },
  { id: "gwangju", name: "광주", fullName: "광주광역시" },
  { id: "daejeon", name: "대전", fullName: "대전광역시" },
  { id: "ulsan", name: "울산", fullName: "울산광역시" },
  { id: "sejong", name: "세종", fullName: "세종특별자치시" },
  { id: "gyeonggi", name: "경기", fullName: "경기도" },
  { id: "gangwon", name: "강원", fullName: "강원특별자치도" },
  { id: "chungbuk", name: "충북", fullName: "충청북도" },
  { id: "chungnam", name: "충남", fullName: "충청남도" },
  { id: "jeonbuk", name: "전북", fullName: "전북특별자치도" },
  { id: "jeonnam", name: "전남", fullName: "전라남도" },
  { id: "gyeongbuk", name: "경북", fullName: "경상북도" },
  { id: "gyeongnam", name: "경남", fullName: "경상남도" },
  { id: "jejudo", name: "제주", fullName: "제주특별자치도" },
];

/** 시·군·구 (검색 결과용) */
export const WEATHER_DISTRICTS: WeatherRegion[] = [
  { id: "suwon", name: "수원시", fullName: "경기 수원시" },
  { id: "chuncheon", name: "춘천시", fullName: "강원 춘천시" },
  { id: "gongju", name: "공주시 우성면", fullName: "충남 공주시 우성면" },
  { id: "cheongju", name: "청주시", fullName: "충북 청주시" },
  { id: "jeonju", name: "전주시", fullName: "전북 전주시" },
  { id: "naju", name: "나주시", fullName: "전남 나주시" },
  { id: "andong", name: "안동시", fullName: "경북 안동시" },
  { id: "changwon", name: "창원시", fullName: "경남 창원시" },
  { id: "jeju", name: "제주시", fullName: "제주특별자치도 제주시" },
];

export const WEATHER_REGIONS: WeatherRegion[] = [...WEATHER_PROVINCES, ...WEATHER_DISTRICTS];

export function getRegionById(id: string): WeatherRegion | undefined {
  return WEATHER_REGIONS.find((r) => r.id === id);
}

/**
 * 지역별 날씨 조회. 실제로는 틸다 API 호출 대상.
 * 현재는 지역 id 기반 결정적 mock (랜덤 없음).
 */
export function getWeatherForRegion(id: string): Weather {
  const region = getRegionById(id);
  if (!region) return DEFAULT_REGION_WEATHER;
  const h = hashDate(id);
  const v = WEATHER_VARIANTS[h % WEATHER_VARIANTS.length];
  const offset = (h % 5) - 2;
  return {
    ...MOCK_WEATHER,
    region: region.name,
    regionFull: region.fullName,
    current: { icon: v.icon, temp: v.temp + offset, desc: v.condition },
    tip:
      v.impact === "high" ? "강수 주의" : v.impact === "warn" ? "흐림" : "",
    today: {
      ...MOCK_WEATHER.today,
      high: v.temp + offset + 2,
      low: v.temp + offset - 4,
    },
  };
}

/* -------------------------------------------------------------------------
 * 날짜별 날씨 (예측 그래프 연동용)
 * 실제로는 틸다 날씨 API 교체 대상. 지금은 date 문자열 기반으로 결정적으로
 * 생성한 mock. 데이터 계약을 분리해 뒀으므로 프론트 코드 변경 없이
 * `getWeatherForDate`만 실제 API 응답으로 갈아끼우면 된다.
 * ---------------------------------------------------------------------- */

export type WeatherImpact = "low" | "warn" | "high";

export type DateWeather = {
  date: string; // YYYY-MM-DD
  icon: string;
  temp: number;
  condition: string;
  impact: WeatherImpact;
  cause: { steps: CauseStep[] };
  reason: string;
};

const IMPACT_MAP: Record<
  WeatherImpact,
  { badge: string; badgeBg: string; badgeBorder: string; badgeText: string }
> = {
  low: {
    badge: "영향 적음",
    badgeBg: "#E6F4EA",
    badgeBorder: "#C7E7CE",
    badgeText: "#1F7A50",
  },
  warn: {
    badge: "주의",
    badgeBg: "#FFF4E5",
    badgeBorder: "#FFD59A",
    badgeText: "#C25E00",
  },
  high: {
    badge: "출하 주의",
    badgeBg: "#FEF3F3",
    badgeBorder: "#F6C9C9",
    badgeText: "#C0392B",
  },
};

export function getWeatherImpactStyle(impact: WeatherImpact) {
  return IMPACT_MAP[impact];
}

const WEATHER_VARIANTS: Omit<DateWeather, "date">[] = [
  {
    icon: "☀️",
    temp: 30,
    condition: "맑음",
    impact: "low",
    cause: {
      steps: [
        { icon: "☀️", t: "맑음", sm: "무강수" },
        { icon: "🍎", t: "정상 수확", sm: "차질 없음" },
        { icon: "📦", t: "반입 유지", sm: "공급 안정" },
      ],
    },
    reason: "맑은 날씨로 출하 차질 없음. 공급 안정으로 가격 변동 요인 적음.",
  },
  {
    icon: "⛅",
    temp: 27,
    condition: "구름 조금",
    impact: "low",
    cause: {
      steps: [
        { icon: "⛅", t: "구름 조금", sm: "무강수" },
        { icon: "🍎", t: "정상 수확", sm: "작업 가능" },
        { icon: "📦", t: "반입 유지", sm: "공급 안정" },
      ],
    },
    reason: "출하 여건 양호. 예측 가격은 수급 흐름에 따라 결정됨.",
  },
  {
    icon: "☁️",
    temp: 26,
    condition: "흐림",
    impact: "warn",
    cause: {
      steps: [
        { icon: "☁️", t: "흐림", sm: "일조 부족" },
        { icon: "🍎", t: "수확 지연 우려", sm: "작업 지연", risk: true },
        { icon: "📦", t: "반입 소폭 감소", sm: "공급 ↓" },
      ],
    },
    reason: "흐린 날씨로 일부 산지 작업 지연 가능. 반입 감소가 소폭 반영됨.",
  },
  {
    icon: "🌧️",
    temp: 24,
    condition: "비",
    impact: "high",
    cause: {
      steps: [
        { icon: "🌧️", t: "강수", sm: "20~35mm", risk: true },
        { icon: "🍎", t: "수확 지연", sm: "작업 차질", risk: true },
        { icon: "📦", t: "반입 감소", sm: "공급 ↓", risk: true },
      ],
    },
    reason:
      "비 예보 · 출하 시 작업 차질 가능. 공급 감소가 추천가에 반영됨.",
  },
  {
    icon: "🌦️",
    temp: 25,
    condition: "소나기",
    impact: "warn",
    cause: {
      steps: [
        { icon: "🌦️", t: "소나기", sm: "5~15mm" },
        { icon: "🍎", t: "수확 일부 지연", sm: "간헐 차질", risk: true },
        { icon: "📦", t: "반입 소폭 감소", sm: "공급 ↓" },
      ],
    },
    reason: "간헐적 강수로 일부 산지 출하 조정 가능. 가격 영향 제한적.",
  },
];

function hashDate(iso: string): number {
  let h = 0;
  for (let i = 0; i < iso.length; i++) h = (h * 31 + iso.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * 특정 날짜의 날씨 조회. 실제로는 틸다 API 호출.
 * 현재는 date 기반 결정적 mock.
 */
export function getWeatherForDate(dateIso: string): DateWeather {
  const h = hashDate(dateIso);
  const v = WEATHER_VARIANTS[h % WEATHER_VARIANTS.length];
  const tempJitter = (h % 5) - 2;
  return {
    date: dateIso,
    icon: v.icon,
    temp: v.temp + tempJitter,
    condition: v.condition,
    impact: v.impact,
    cause: v.cause,
    reason: v.reason,
  };
}


/* -------------------------------------------------------------------------
 * 활성 날씨 소스
 *
 * 실제 연결 여부: 현재 이 앱에는 지역/현재 위치 날씨 응답을 주는 소스가 연결되어
 * 있지 않다(WEATHER_SOURCE_CONNECTED = false). 틸다 JSON의 market_weather는 도매시장
 * 소재지 날씨라 농장·현재 위치 날씨로 쓰지 않으며, AI 예측 화면의 시장 날씨는
 * 이 모듈을 거치지 않고 예측 repository에서만 읽는다.
 *
 * 예시 표시 모드(WEATHER_EXAMPLE_MODE): 실제 연동 전 UI 검토·시연을 위해 위의 고정
 * 예시(MOCK_WEATHER / DEFAULT_REGION_WEATHER / 지역별 예시)를 홈 날씨 카드와 /weather
 * 상세에 보여준다. 실제 수신 값이 아니므로 연결 플래그와 별개로 둔다.
 * 예시 모드를 끄고 실제 소스도 없으면 null → 기존 빈 상태("날씨 정보가 없어요").
 * 실제 소스 연결 시 WEATHER_SOURCE_CONNECTED를 true로 하고 getConnectedWeather의
 * 연결 분기만 실제 응답 매핑으로 교체한다.
 * ---------------------------------------------------------------------- */
export const WEATHER_SOURCE_CONNECTED = false;

/** 실제 연동 전 시연용 예시 표시 모드. false면 실제 응답이 있을 때만 표시. */
export const WEATHER_EXAMPLE_MODE = true;

export function getConnectedWeather(
  regionId: string | null,
  granted: boolean | null,
  mode: { connected: boolean; example: boolean } = {
    connected: WEATHER_SOURCE_CONNECTED,
    example: WEATHER_EXAMPLE_MODE,
  },
): Weather | null {
  // 실제 응답 매핑이 아직 없으므로 연결 분기도 현재는 예시 값을 쓴다 (연결 시 교체).
  if (!mode.connected && !mode.example) return null;
  if (regionId) return getWeatherForRegion(regionId);
  return granted === true ? MOCK_WEATHER : DEFAULT_REGION_WEATHER;
}

/** 날씨 응답이 없을 때도 지역 선택 버튼에 보여줄 지역명 */
export function weatherRegionLabel(regionId: string | null, granted: boolean | null): string {
  if (regionId) return getRegionById(regionId)?.name ?? "지역 선택";
  return granted === true ? "현재 위치" : "서울";
}

export const WEATHER_EMPTY_MESSAGE = "날씨 정보가 없어요";
