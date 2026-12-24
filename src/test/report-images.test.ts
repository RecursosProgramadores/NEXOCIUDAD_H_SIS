import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { prepareImage, type ReportImage } from "@/lib/report-images";
import { fakeImageTools, photo } from "./fake-images";

const MB = 1024 * 1024;
const added = (file: File): ReportImage => ({
  id: file.name,
  original: file,
  blob: file,
  preview: "",
});

beforeEach(() => void fakeImageTools());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Preparación de fotos", () => {
  it.each(["jpeg", "png", "webp"] as const)("convierte %s a WebP", async (kind) => {
    const image = await prepareImage(photo(`foto.${kind}`, kind), []);
    expect(image.blob.type).toBe("image/webp");
  });

  it("reduce el lado mayor a 2048 px sin deformar", async () => {
    const drawn = fakeImageTools({ width: 4000, height: 3000 });
    await prepareImage(photo("grande.jpg"), []);
    expect(drawn).toEqual([[2048, 1536]]);
  });

  it("no agranda una foto pequeña", async () => {
    const drawn = fakeImageTools({ width: 800, height: 600 });
    await prepareImage(photo("chica.jpg"), []);
    expect(drawn).toEqual([[800, 600]]);
  });

  it("envía JPG si el navegador no sabe crear WebP", async () => {
    fakeImageTools({ webp: false });
    expect((await prepareImage(photo("safari.png", "png"), [])).blob.type).toBe("image/jpeg");
  });

  it.each([
    ["un SVG", new File(["<svg xmlns='…'/>"], "a.svg", { type: "image/svg+xml" })],
    ["un SVG con extensión JPG", new File(["<svg xmlns='…'/>"], "a.jpg", { type: "image/jpeg" })],
    ["un ejecutable", new File(["MZ\u0000\u0000"], "a.png", { type: "image/png" })],
    ["un archivo vacío", new File([], "a.webp", { type: "image/webp" })],
  ])("rechaza %s", async (_name, file) => {
    await expect(prepareImage(file, [])).rejects.toThrow("no es una foto JPG, PNG o WebP");
  });

  it("rechaza una foto dañada", async () => {
    vi.stubGlobal("createImageBitmap", () => Promise.reject(new Error("decode")));
    await expect(prepareImage(photo("rota.jpg"), [])).rejects.toThrow("dañada");
  });

  it("acepta 5 MB justos y rechaza un byte más", async () => {
    await expect(prepareImage(photo("a.jpg", "jpeg", 5 * MB), [])).resolves.toBeDefined();
    await expect(prepareImage(photo("a.jpg", "jpeg", 5 * MB + 1), [])).rejects.toThrow("5 MB");
  });

  it("rechaza la sexta foto y pasar de 15 MB en total", async () => {
    const five = ["1", "2", "3", "4", "5"].map((name) => added(photo(name)));
    await expect(prepareImage(photo("6"), five)).rejects.toThrow("máximo es 5");
    const heavy = ["1", "2", "3"].map((name) => added(photo(name, "jpeg", 5 * MB)));
    await expect(prepareImage(photo("4"), heavy)).rejects.toThrow("15 MB");
  });

  it("avisa si la foto ya estaba", async () => {
    const file = photo("igual.jpg");
    await expect(prepareImage(file, [added(file)])).rejects.toThrow("ya estaba");
  });
});
