/**
 * /crop-select(from=prediction)에서 예측 가능 품목을 표시하기 위한 레거시 목록만 남긴다.
 * AI 예측 화면의 품목·시장·가격은 data/source(SQL v3 원본)에서만 읽는다.
 */
import type { PredictableCrop } from "./types";

export const PREDICTABLE_CROPS: PredictableCrop[] = [
  {
    id: "apple",
    name: "사과",
    categoryName: "과실류",
    varietyName: "사과(일반)",
    emoji: "🍎",
    marketId: "seoul-garak",
    marketName: "서울가락",
    unit: "10kg 기준",
    isPredictable: true,
    predictionStatus: "available",
  },
  {
    id: "cabbage",
    name: "배추",
    categoryName: "채소류",
    varietyName: "배추(일반)",
    emoji: "🥬",
    marketId: "seoul-garak",
    marketName: "서울가락",
    unit: "10kg 기준",
    isPredictable: true,
    predictionStatus: "available",
  },
  {
    id: "radish",
    name: "무",
    categoryName: "근채류",
    varietyName: "무(일반)",
    emoji: "🥕",
    marketId: "seoul-garak",
    marketName: "서울가락",
    unit: "20kg 기준",
    isPredictable: true,
    predictionStatus: "available",
  },
  {
    id: "onion",
    name: "양파",
    categoryName: "양념채소",
    varietyName: "양파(일반)",
    emoji: "🧅",
    marketId: "seoul-garak",
    marketName: "서울가락",
    unit: "15kg 기준",
    isPredictable: true,
    predictionStatus: "available",
  },
  {
    id: "garlic",
    name: "마늘",
    categoryName: "양념채소",
    varietyName: "깐마늘",
    emoji: "🧄",
    marketId: "seoul-garak",
    marketName: "서울가락",
    unit: "1kg 기준",
    isPredictable: true,
    predictionStatus: "available",
  },
];

export function isPredictableCropId(id: string | undefined | null): boolean {
  if (!id) return false;
  return PREDICTABLE_CROPS.some((c) => c.id === id);
}

export function getPredictableCrop(
  id: string | undefined | null,
): PredictableCrop | undefined {
  if (!id) return undefined;
  return PREDICTABLE_CROPS.find((c) => c.id === id);
}

