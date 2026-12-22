/** Ray casting estándar — funciona igual para pares [lat, lng] que para [x, y]. */
export function puntoEnPoligono(
  punto: [number, number],
  poligono: [number, number][],
): boolean {
  const [x, y] = punto;
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i]!;
    const [xj, yj] = poligono[j]!;
    const interseca =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (interseca) dentro = !dentro;
  }
  return dentro;
}
