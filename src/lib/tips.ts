import type { FoundationId } from "./model";

// Base tips per foundation: shown right away and used as a fallback when the plan service is unavailable.
// solution is a matching tool from the instrumenty.svpanov.ru catalog.
export const TIPS: Record<FoundationId, { actions: string[]; solution: string }> = {
  unique: {
    actions: [
      "Сформулируйте одну фразу «почему мы», которую клиент сможет повторить другу, и повесьте её на входе и в мессенджерах.",
      "Добавьте в услугу деталь, которой нет у конкурентов: мини-ритуал, подарок, особую упаковку результата.",
    ],
    solution: "Больше ценности",
  },
  product: {
    actions: [
      "Соберите 2–3 готовых пакета «услуга + дополнение» со скидкой 10% — их проще купить, чем выбирать по одной.",
      "Дайте администратору короткий скрипт: одно уместное предложение дополнения на каждом визите.",
    ],
    solution: "Сильная продуктовая линейка",
  },
  experience: {
    actions: [
      "Продумайте первые 5 минут визита нового клиента: встреча по имени, напиток, короткий рассказ, что будет дальше.",
      "Через 2 дня после первого визита спросите, всё ли понравилось — и сразу предложите удобное время следующего.",
    ],
    solution: "Welcome Pack",
  },
  care: {
    actions: [
      "Записывайте клиента на следующий визит прямо на выходе — это самый дешёвый способ вернуть его.",
      "Настройте автонапоминание в мессенджере за неделю до типичного срока повторного визита.",
    ],
    solution: "Comeback Service",
  },
  referral: {
    actions: [
      "Дайте клиенту повод рекомендовать: подарочный визит для друга, который действует 2 недели.",
      "Договоритесь с 2–3 соседними бизнесами о взаимных подарках для клиентов.",
    ],
    solution: "Тот самый сарафан",
  },
};

export const CATALOG_URL = "https://instrumenty.svpanov.ru";

// The studio site, the target of the call to action under the plan.
export const STUDIO_URL = "https://svpanov.ru/";
