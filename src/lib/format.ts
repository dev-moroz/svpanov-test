export function pct(x: number) {
  return `${Math.round(x * 100)}%`;
}

export function rub(x: number) {
  return `${Math.round(x).toLocaleString("ru-RU")} ₽`;
}

/** Short sum format: 1,2 млн ₽ / 340 тыс ₽ */
export function rubShort(x: number) {
  const thousands = Math.round(x / 1000);
  if (x >= 1_000_000 || thousands >= 1000) {
    const millions = Math.round(x / 100_000) / 10;
    return `${String(millions).replace(".", ",")} млн ₽`;
  }
  if (x >= 1000) return `${thousands} тыс ₽`;
  return rub(x);
}
