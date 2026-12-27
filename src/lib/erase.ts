// The erasure: a picture breaks into squares that shrink into motes, from its
// bottom right corner. Squares are canvases, because a new
// <img> of the same picture would first be blank.

const COLUMNS = 6;
const DURATION = 1100;

/** Copies what `image` shows in its box, at screen density. */
export function snapshot(image: HTMLImageElement): HTMLCanvasElement | null {
  const { clientWidth: width, clientHeight: height } = image;
  const { naturalWidth, naturalHeight } = image;
  if (!image.complete || !naturalWidth || !width || !height) return null;
  const { objectFit, objectPosition } = getComputedStyle(image);
  const ratios = [width / naturalWidth, height / naturalHeight];
  const scale =
    objectFit === "contain" ? Math.min(...ratios) : Math.max(...ratios);
  const [x = 50, y = 50] = objectPosition.split(" ").map(parseFloat);
  const density = Math.min(2, devicePixelRatio);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.scale(density, density);
  context.drawImage(
    image,
    ((width - naturalWidth * scale) * x) / 100,
    ((height - naturalHeight * scale) * y) / 100,
    naturalWidth * scale,
    naturalHeight * scale,
  );
  return canvas;
}

/** Draws on `square` the part of `picture` that starts at `left`, `top`. */
export function drawSquare(
  square: HTMLCanvasElement,
  picture: HTMLCanvasElement,
  {
    left,
    top,
    width,
    height,
  }: Record<"left" | "top" | "width" | "height", number>,
): void {
  square.width = Math.ceil(width);
  square.height = Math.ceil(height);
  square.getContext("2d")?.drawImage(picture, -left, -top);
}

/** Lays the squares over `image`, inside `parent`, and shrinks them. */
function shatter(image: HTMLImageElement, parent: HTMLElement) {
  const picture = snapshot(image);
  if (!picture) return null;
  const dust = document.createElement("div");
  const from = parent.getBoundingClientRect();
  const box = image.getBoundingClientRect();
  Object.assign(dust.style, {
    position: "absolute",
    left: `${box.left - from.left}px`,
    top: `${box.top - from.top}px`,
    width: `${image.clientWidth}px`,
    height: `${image.clientHeight}px`,
    pointerEvents: "none",
  });
  dust.ariaHidden = "true";
  const width = picture.width / COLUMNS;
  const height = picture.height / COLUMNS;
  const last = 2 * (COLUMNS - 1);
  const animations: Animation[] = [];
  for (let i = 0; i < COLUMNS * COLUMNS; i++) {
    const column = i % COLUMNS;
    const row = Math.floor(i / COLUMNS);
    const square = document.createElement("canvas");
    drawSquare(square, picture, {
      left: column * width,
      top: row * height,
      width,
      height,
    });
    Object.assign(square.style, {
      position: "absolute",
      left: `${(column * 100) / COLUMNS}%`,
      top: `${(row * 100) / COLUMNS}%`,
      // Slightly larger, otherwise thin lines show between the squares.
      width: `${100 / COLUMNS + 0.15}%`,
      height: `${100 / COLUMNS + 0.15}%`,
    });
    dust.append(square);
    animations.push(
      square.animate(
        [
          { transform: "none", borderRadius: "0", opacity: 1 },
          { transform: "scale(0)", borderRadius: "50%", opacity: 0 },
        ],
        {
          duration: DURATION / 2,
          delay: ((DURATION / 2) * (last - column - row)) / last,
          easing: "ease-in",
          fill: "both",
        },
      ),
    );
  }
  parent.append(dust);
  return { dust, animations };
}

/** Svelte `out:` transition of an element that holds a picture. */
export function erase(
  node: HTMLElement,
  { still }: { still: boolean },
): { duration: number } {
  // The last one is on top: the original once loaded, else the thumbnail.
  const image = [...node.querySelectorAll("img")]
    .filter(({ complete, naturalWidth }) => complete && naturalWidth)
    .at(-1);
  if (still || !image) return { duration: 0 };
  const content = [...node.children] as HTMLElement[];
  if (!shatter(image, node)) return { duration: 0 };
  for (const element of content) element.style.visibility = "hidden";
  node.style.zIndex = "1"; // above the photos that take its place
  return { duration: DURATION };
}

/** Erases a picture that stays in the page. Returns how to show it again. */
export async function eraseImage(
  image: HTMLImageElement,
  parent: HTMLElement,
): Promise<() => void> {
  const shattered = shatter(image, parent);
  if (!shattered) return () => {};
  image.style.visibility = "hidden";
  await Promise.all(shattered.animations.map(({ finished }) => finished));
  return () => {
    shattered.dust.remove();
    image.style.visibility = "";
  };
}
