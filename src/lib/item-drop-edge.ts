// Onde soltar um item sobre outro: antes ("above") ou depois ("below") dele na
// ordem de leitura. Regras puras, sem React.

/** Trilhas de um `grid-template-columns` calculado ("272px 272px" → 2; "none" → 1). */
export function gridTrackCount(template: string): number {
  const tracks = template.trim().split(/\s+/).filter((t) => t && t !== "none");
  return Math.max(1, tracks.length);
}

/**
 * Numa lista de uma trilha decide a metade de cima/baixo (linha horizontal);
 * numa grade de várias trilhas decide a metade esquerda/direita (linha
 * vertical), porque "depois" é o vizinho da direita, não o de baixo.
 */
export function itemDropEdge(
  pointer: { x: number; y: number },
  rect: { left: number; top: number; width: number; height: number },
  tracks: number
): { edge: "above" | "below"; axis: "x" | "y" } {
  if (tracks > 1) {
    return { edge: pointer.x - rect.left < rect.width / 2 ? "above" : "below", axis: "x" };
  }
  return { edge: pointer.y - rect.top < rect.height / 2 ? "above" : "below", axis: "y" };
}
