import { vi } from "vitest";

const signatures = {
  jpeg: [0xff, 0xd8, 0xff, 0xe0],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  webp: [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
};

// jsdom no trae este método, que todos los navegadores actuales tienen.
Blob.prototype.arrayBuffer ??= function (this: Blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(this);
  });
};

/** Un archivo que empieza como una foto de verdad y ocupa `size` bytes. */
export function photo(name: string, kind: keyof typeof signatures = "jpeg", size = 2000) {
  const bytes = new Uint8Array(size);
  bytes.set(signatures[kind]);
  return new File([bytes], name, { type: `image/${kind}` });
}

/** jsdom no abre ni dibuja imágenes. Devuelve los lienzos creados para comprobar el tamaño. */
export function fakeImageTools({ width = 4000, height = 3000, webp = true } = {}) {
  const drawn: [number, number][] = [];
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(() => Promise.resolve({ width, height, close: () => {} })),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    fillRect: () => {},
    drawImage: () => {},
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
    this: HTMLCanvasElement,
    done,
    type,
  ) {
    drawn.push([this.width, this.height]);
    done(new Blob(["foto"], { type: type === "image/webp" && !webp ? "image/png" : type! }));
  });
  URL.createObjectURL = vi.fn(() => "blob:prueba");
  URL.revokeObjectURL = vi.fn();
  return drawn;
}
