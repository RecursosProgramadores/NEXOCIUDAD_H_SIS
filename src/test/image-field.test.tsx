import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ImageField } from "@/components/panel/image-field";
import { PanelError } from "@/lib/panel/errors";
import { uploadEditorialImage } from "@/lib/panel/tourism";

import { photo } from "./fake-images";

vi.mock("@/lib/panel/tourism", () => ({ uploadEditorialImage: vi.fn() }));
const upload = vi.mocked(uploadEditorialImage);

function show(value = "") {
  const onDirty = vi.fn();
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <form>
        <ImageField name="image_url" label="Imagen" value={value} onDirty={onDirty} />
      </form>
    </QueryClientProvider>,
  );
  const form = container.querySelector("form")!;
  return { form, onDirty, saved: () => new FormData(form).get("image_url") };
}
const choose = () =>
  fireEvent.change(screen.getByLabelText(/^(Imagen|Cambiar)/, { selector: "[type=file]" }), {
    target: { files: [photo("foto.jpg")] },
  });

afterEach(() => {
  cleanup();
  upload.mockReset();
});

describe("Imagen de una ficha", () => {
  it("sube la foto y no deja guardar hasta que termina", async () => {
    let finish = (_url: string) => {};
    upload.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { form, onDirty, saved } = show();
    choose();
    await waitFor(() => expect(form.checkValidity()).toBe(false));
    finish("https://ejemplo.test/subida.webp");
    await waitFor(() => expect(saved()).toBe("https://ejemplo.test/subida.webp"));
    expect(form.checkValidity()).toBe(true);
    expect(onDirty).toHaveBeenCalled();
  });

  it("si falla, lo explica y conserva la foto anterior", async () => {
    upload.mockRejectedValue(new PanelError("validation", "La foto pesa más de 5 MB."));
    const { saved } = show("https://ejemplo.test/anterior.webp");
    choose();
    expect(await screen.findByText("La foto pesa más de 5 MB.")).toBeInTheDocument();
    expect(saved()).toBe("https://ejemplo.test/anterior.webp");
  });

  it("se puede quitar, y descartar los cambios la devuelve", () => {
    const { form, saved } = show("https://ejemplo.test/anterior.webp");
    fireEvent.click(screen.getByRole("button", { name: "Quitar" }));
    expect(saved()).toBe("");
    fireEvent.reset(form);
    expect(saved()).toBe("https://ejemplo.test/anterior.webp");
  });

  it("también acepta un enlace https", () => {
    const { saved } = show();
    const link = screen.getByLabelText("Imagen: enlace https");
    fireEvent.blur(link, { target: { value: "http://ejemplo.test/a.webp" } });
    expect(saved()).toBe("");
    fireEvent.blur(link, { target: { value: "https://ejemplo.test/a.webp" } });
    expect(saved()).toBe("https://ejemplo.test/a.webp");
  });
});
