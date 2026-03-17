// All inputs/outputs in mm or mm²

export interface Point { x: number; y: number }

// Shoelace theorem
export function shoelaceArea(vertices: Point[]): number {
  const n = vertices.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    sum += vertices[i].x * vertices[j].y;
    sum -= vertices[j].x * vertices[i].y;
  }
  return Math.abs(sum) / 2;
}

// Named shapes — inputs are in mm
export function triangleArea(a: number, b: number, c: number): number {
  const s = (a + b + c) / 2;
  const val = s * (s - a) * (s - b) * (s - c);
  if (val <= 0) return 0;
  return Math.sqrt(val);
}

export function squareArea(side: number): number {
  return side * side;
}

export function rectangleArea(width: number, height: number): number {
  return width * height;
}

export function regularPolygonArea(sideLength: number, numSides: number): number {
  if (numSides < 3 || sideLength <= 0) return 0;
  return (numSides * sideLength * sideLength) / (4 * Math.tan(Math.PI / numSides));
}

// Pentagon: 5 sides
export function pentagonArea(side: number): number {
  return regularPolygonArea(side, 5);
}

// Hexagon: 6 sides  (test: side=10ft → 259.8 ft²)
export function hexagonArea(side: number): number {
  return regularPolygonArea(side, 6);
}

// L-shape: rectangle minus cut-out
export function lShapeArea(
  outerWidth: number,
  outerHeight: number,
  cutWidth: number,
  cutHeight: number
): number {
  const total = outerWidth * outerHeight;
  const cut = cutWidth * cutHeight;
  if (cut > total) return 0;
  return total - cut;
}
